import { Prisma } from '@prisma/client';
import { prisma } from '../../prisma';
import { selectFinalists } from '../../../lib/final';
import { DomainError } from '../errors';
import type { ScopeUser } from './owner';
import { findScopedEvent } from './registrations';

// Sem 'server-only', como os demais commands.

export const FINAL_MESSAGES = {
  noDraw: 'Gere o sorteio antes de fechar a classificatória.',
  published: 'O resultado desta prova já foi publicado.',
  closed: 'A classificatória já foi fechada.',
  notClosed: 'A classificatória não está fechada.',
  noFinalists: 'Nenhuma dupla vai à final: não há corrida com tempo dentro do corte.',
  finalTimes: 'Já há tempos lançados na final: limpe-os antes de reabrir a classificatória.',
} as const;

type Tx = Prisma.TransactionClient;

/** Trava a prova e devolve o sorteio vigente; recusa prova publicada. */
async function lockLatestDraw(tx: Tx, eventId: string) {
  await tx.$executeRaw`SELECT 1 FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id: eventId }, select: { status: true, publishedAt: true } });
  if (!event || event.status === 'FINISHED' || event.publishedAt) throw new DomainError(FINAL_MESSAGES.published, { status: 409 });
  const draw = await tx.draw.findFirst({ where: { eventId }, orderBy: { version: 'desc' }, select: { id: true, qualifyingClosedAt: true } });
  if (!draw) throw new DomainError(FINAL_MESSAGES.noDraw, { status: 422 });
  return draw;
}

/**
 * Fecha a classificatória e monta a final no mesmo sorteio: uma corrida de 1 boi por
 * dupla classificada, da menor para a maior média (empate sorteado), numerada depois
 * da última corrida. As corridas sem tempo completo ficam sem aproveitamento (ABSENT).
 */
export async function closeQualifying(user: ScopeUser, eventId: string, cutTime: number | null, random: () => number = Math.random) {
  await findScopedEvent(user, eventId);
  return prisma.$transaction(async (tx) => {
    const draw = await lockLatestDraw(tx, eventId);
    if (draw.qualifyingClosedAt) throw new DomainError(FINAL_MESSAGES.closed, { status: 409 });
    const runs = await tx.run.findMany({ where: { drawId: draw.id }, orderBy: { runNumber: 'asc' } });
    const entries = runs.map((run) => ({
      run,
      id: run.id,
      average: run.status === 'COMPLETED' && !run.isNt && run.totalTime !== null ? Number(run.totalTime) / run.numberOfBulls : null,
    }));
    const { finalists } = selectFinalists(entries, cutTime, random);
    if (!finalists.length) throw new DomainError(FINAL_MESSAGES.noFinalists, { status: 422 });

    const lastNumber = Math.max(...runs.map((r) => r.runNumber));
    const finalPhase = Math.max(...runs.map((r) => r.phase)) + 1;
    const finalBattery = Math.max(...runs.map((r) => r.battery)) + 1;
    await tx.run.createMany({
      data: finalists.map(({ run }, index) => ({
        drawId: draw.id,
        runNumber: lastNumber + index + 1,
        phase: finalPhase,
        round: 1,
        battery: finalBattery,
        headAthleteId: run.headAthleteId,
        heelAthleteId: run.heelAthleteId,
        headGroup: run.headGroup,
        heelGroup: run.heelGroup,
        combinedHandicap: run.combinedHandicap,
        numberOfBulls: 1,
        stage: 'FINAL' as const,
        qualifyingRunId: run.id,
      })),
    });
    await tx.run.updateMany({ where: { drawId: draw.id, stage: 'QUALIFYING', status: { in: ['PENDING', 'IN_PROGRESS'] } }, data: { status: 'ABSENT' } });
    await tx.draw.update({ where: { id: draw.id }, data: { qualifyingClosedAt: new Date(), finalCutTime: cutTime } });
    return { finalists: finalists.length };
  });
}

/** Desfaz o fechamento (corte errado, tempo esquecido): só enquanto a final não tem tempo lançado. */
export async function reopenQualifying(user: ScopeUser, eventId: string) {
  await findScopedEvent(user, eventId);
  return prisma.$transaction(async (tx) => {
    const draw = await lockLatestDraw(tx, eventId);
    if (!draw.qualifyingClosedAt) throw new DomainError(FINAL_MESSAGES.notClosed, { status: 409 });
    const finalTimes = await tx.runTime.count({ where: { run: { drawId: draw.id, stage: 'FINAL' } } });
    if (finalTimes > 0) throw new DomainError(FINAL_MESSAGES.finalTimes, { status: 409 });
    await tx.run.deleteMany({ where: { drawId: draw.id, stage: 'FINAL' } });
    // Sem aproveitamento volta ao estado de antes: com algum tempo = em andamento; sem = pendente.
    await tx.run.updateMany({ where: { drawId: draw.id, status: 'ABSENT', times: { some: {} } }, data: { status: 'IN_PROGRESS' } });
    await tx.run.updateMany({ where: { drawId: draw.id, status: 'ABSENT' }, data: { status: 'PENDING' } });
    await tx.draw.update({ where: { id: draw.id }, data: { qualifyingClosedAt: null, finalCutTime: null } });
    return null;
  });
}

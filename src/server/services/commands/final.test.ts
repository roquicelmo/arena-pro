import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $executeRaw: vi.fn(),
    event: { findUnique: vi.fn() },
    draw: { findFirst: vi.fn(), update: vi.fn() },
    run: { findMany: vi.fn(), createMany: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
    runTime: { count: vi.fn() },
  };
  return { tx, prisma: { event: { findFirst: vi.fn() }, $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)) } };
});
vi.mock('../../prisma', () => ({ prisma }));

import { closeQualifying, reopenQualifying } from './final';

const user = { id: 'u1', role: 'USER' };
const qRun = (id: string, runNumber: number, over: Record<string, unknown> = {}) => ({
  id, runNumber, phase: 2, battery: 2, headAthleteId: `h${id}`, heelAthleteId: `p${id}`, headGroup: 'A', heelGroup: 'B',
  combinedHandicap: '5', numberOfBulls: 2, status: 'COMPLETED', isNt: false, totalTime: null, stage: 'QUALIFYING', ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  prisma.event.findFirst.mockResolvedValue({ id: 'e1', createdById: 'u1', status: 'IN_PROGRESS', publishedAt: null });
  tx.event.findUnique.mockResolvedValue({ status: 'IN_PROGRESS', publishedAt: null });
  tx.draw.findFirst.mockResolvedValue({ id: 'd1', qualifyingClosedAt: null });
  tx.runTime.count.mockResolvedValue(0);
});

describe('closeQualifying', () => {
  it('cria a final de 1 boi, da menor para a maior média, depois da última corrida', async () => {
    tx.run.findMany.mockResolvedValue([
      qRun('a', 1, { totalTime: '17.00' }), // média 8,5
      qRun('b', 2, { status: 'ELIMINATED', isNt: true }),
      qRun('c', 3, { totalTime: '20.50' }), // 10,25
      qRun('d', 4, { status: 'PENDING' }),
    ]);
    await expect(closeQualifying(user, 'e1', null)).resolves.toEqual({ finalists: 2 });
    const data = tx.run.createMany.mock.calls[0][0].data;
    expect(data.map((r: { qualifyingRunId: string; runNumber: number }) => [r.qualifyingRunId, r.runNumber])).toEqual([['a', 5], ['c', 6]]);
    expect(data[0]).toMatchObject({ numberOfBulls: 1, stage: 'FINAL', phase: 3, battery: 3, headAthleteId: 'ha', heelAthleteId: 'pa' });
    expect(tx.run.updateMany.mock.calls[0][0]).toMatchObject({ where: { stage: 'QUALIFYING', status: { in: ['PENDING', 'IN_PROGRESS'] } }, data: { status: 'ABSENT' } });
    expect(tx.draw.update.mock.calls[0][0].data).toMatchObject({ qualifyingClosedAt: expect.any(Date), finalCutTime: null });
  });

  it('tempo de corte deixa de fora quem passou dele', async () => {
    tx.run.findMany.mockResolvedValue([qRun('a', 1, { totalTime: '17.00' }), qRun('c', 2, { totalTime: '20.50' })]);
    await closeQualifying(user, 'e1', 9);
    expect(tx.run.createMany.mock.calls[0][0].data.map((r: { qualifyingRunId: string }) => r.qualifyingRunId)).toEqual(['a']);
    expect(tx.draw.update.mock.calls[0][0].data.finalCutTime).toBe(9);
  });

  it('nenhum finalista = 422; já fechada = 409; publicada = 409', async () => {
    tx.run.findMany.mockResolvedValue([qRun('a', 1, { totalTime: '30.00' })]);
    await expect(closeQualifying(user, 'e1', 9)).rejects.toMatchObject({ status: 422 });
    tx.draw.findFirst.mockResolvedValue({ id: 'd1', qualifyingClosedAt: new Date() });
    await expect(closeQualifying(user, 'e1', null)).rejects.toMatchObject({ status: 409, message: 'A classificatória já foi fechada.' });
    tx.event.findUnique.mockResolvedValue({ status: 'FINISHED', publishedAt: new Date() });
    await expect(closeQualifying(user, 'e1', null)).rejects.toMatchObject({ status: 409 });
    expect(tx.run.createMany).not.toHaveBeenCalled();
  });

  it('prova fora do escopo = 404', async () => {
    prisma.event.findFirst.mockResolvedValue(null);
    await expect(closeQualifying({ id: 'uB', role: 'USER' }, 'e1', null)).rejects.toMatchObject({ status: 404 });
  });
});

describe('reopenQualifying', () => {
  it('apaga a final e devolve o estado das corridas sem aproveitamento', async () => {
    tx.draw.findFirst.mockResolvedValue({ id: 'd1', qualifyingClosedAt: new Date() });
    await reopenQualifying(user, 'e1');
    expect(tx.run.deleteMany.mock.calls[0][0].where).toEqual({ drawId: 'd1', stage: 'FINAL' });
    expect(tx.run.updateMany.mock.calls.map((c) => c[0].data.status)).toEqual(['IN_PROGRESS', 'PENDING']);
    expect(tx.draw.update.mock.calls[0][0].data).toEqual({ qualifyingClosedAt: null, finalCutTime: null });
  });

  it('com tempo lançado na final = 409', async () => {
    tx.draw.findFirst.mockResolvedValue({ id: 'd1', qualifyingClosedAt: new Date() });
    tx.runTime.count.mockResolvedValue(1);
    await expect(reopenQualifying(user, 'e1')).rejects.toMatchObject({ status: 409 });
    expect(tx.run.deleteMany).not.toHaveBeenCalled();
  });
});

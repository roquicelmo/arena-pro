import { Prisma } from '@prisma/client';
import { prisma } from '../../prisma';
import { DomainError, notFound } from '../errors';
import { isAdmin, isManager } from '../../permissions';
import { accessScope, eventScope } from '../scope';
import type { ScopeUser } from './owner';

// Sem 'server-only': os handlers do Pages API importam estes commands.

export type RegistrationCategory = 'CABECEIRO' | 'PEZEIRO';

/** Prova no escopo do usuário (senão "Prova não encontrada.", sem revelar existência). */
export async function findScopedEvent(user: ScopeUser, eventId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, ...eventScope(user) },
    select: { id: true, createdById: true, status: true, publishedAt: true },
  });
  if (!event) throw notFound('Prova');
  return event;
}

/**
 * Atletas que podem ser inscritos numa prova: Admin/Manager inscrevem qualquer atleta
 * ativo (inclusive os antigos, sem dono); os demais, os do dono da prova ou
 * compartilhados com ele (spec 6.9).
 */
export const registrableAthleteScope = (user: ScopeUser, eventOwnerId: string) =>
  isAdmin(user.role) || isManager(user.role) ? {} : accessScope({ id: eventOwnerId, role: 'USER' });

const CATEGORY_LABEL: Record<RegistrationCategory, string> = { CABECEIRO: 'cabeceiro', PEZEIRO: 'pezeiro' };
const duplicate = (category: RegistrationCategory) =>
  new DomainError(`Este atleta já está inscrito como ${CATEGORY_LABEL[category]} nesta prova.`, { status: 409, field: 'athleteId' });

/**
 * Inscreve um atleta ativo do escopo acima numa categoria. O mesmo atleta pode
 * entrar como cabeceiro e como pezeiro (uma inscrição por categoria). Reativa
 * inscrição cancelada; inscrição ativa repetida na mesma categoria = 409.
 */
export async function registerAthlete(user: ScopeUser, eventId: string, input: { athleteId: string; category: RegistrationCategory }) {
  const event = await findScopedEvent(user, eventId);
  const athlete = await prisma.athlete.findFirst({
    where: { id: input.athleteId, active: true, ...registrableAthleteScope(user, event.createdById) },
    select: { id: true },
  });
  if (!athlete) throw new DomainError('Atleta não encontrado ou inativo.', { status: 404, field: 'athleteId' });

  const existing = await prisma.eventRegistration.findUnique({
    where: { eventId_athleteId_category: { eventId, athleteId: athlete.id, category: input.category } },
  });
  if (existing?.status === 'ACTIVE') throw duplicate(input.category);

  try {
    return await (existing
    ? prisma.eventRegistration.update({
        where: { id: existing.id },
        data: { status: 'ACTIVE', cancelledAt: null, registeredAt: new Date() },
        include: { athlete: true },
      })
    : prisma.eventRegistration.create({
        data: { eventId, athleteId: athlete.id, category: input.category },
        include: { athlete: true },
      }));
  } catch (error) {
    // Dois cliques simultâneos na primeira inscrição: a unicidade (eventId, athleteId, category) vira 409.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw duplicate(input.category);
    throw error;
  }
}

export async function cancelRegistration(user: ScopeUser, eventId: string, registrationId: string): Promise<void> {
  await findScopedEvent(user, eventId);
  const registration = await prisma.eventRegistration.findFirst({
    where: { id: registrationId, eventId, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!registration) throw new DomainError('Inscrição ativa não encontrada.', { status: 404 });
  await prisma.eventRegistration.update({ where: { id: registration.id }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
}

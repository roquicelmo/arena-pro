import type { Competitor, Run } from '../types/roping';
import type { EventSummary } from '../types/events';
import type { ArenaOption } from '../types/arenas';
import { finalResult } from './final';

export interface PersistedAthlete {
  id: string;
  registrationNo: string | null;
  name: string;
  city: string | null;
  nickname?: string | null;
  state?: string | null;
  club?: string | null;
  cityCode?: number | null;
  headHandicap: number | string | null;
  heelHandicap: number | string | null;
  ownerId?: string | null;
  owner?: { name: string | null };
}

export interface PersistedRun {
  id: string;
  runNumber: number;
  phase: number;
  round: number;
  battery: number;
  headGroup: string | null;
  heelGroup: string | null;
  combinedHandicap: number | string;
  numberOfBulls: number;
  totalTime: number | string | null;
  averageTime: number | string | null;
  isNt: boolean;
  stage?: 'QUALIFYING' | 'FINAL';
  qualifyingRunId?: string | null;
  headAthlete: PersistedAthlete;
  heelAthlete: PersistedAthlete;
  times: Array<{ bullNumber: number; timeSeconds: number | string | null; isNt: boolean }>;
}

export type DbEventStatus = 'DRAFT' | 'OPEN' | 'DRAWN' | 'IN_PROGRESS' | 'FINISHED' | 'CANCELLED';

export interface PersistedEvent {
  id: string;
  name: string;
  eventDate: Date | string;
  status: DbEventStatus;
  arena: { name: string };
  createdBy: { id: string; name: string | null; email: string };
  _count: { registrations: number; draws: number };
}

export const toCompetitor = (athlete: PersistedAthlete, role: 'head' | 'heel' = 'head'): Competitor => {
  const headHandicap = athlete.headHandicap == null ? undefined : Number(athlete.headHandicap);
  const heelHandicap = athlete.heelHandicap == null ? undefined : Number(athlete.heelHandicap);
  return {
    id: athlete.id,
    registrationNo: athlete.registrationNo ?? undefined,
    nome: athlete.name,
    apelido: athlete.nickname ?? undefined,
    cidade: athlete.city ?? undefined,
    estado: athlete.state ?? undefined,
    clube: athlete.club ?? undefined,
    cityCode: athlete.cityCode ?? undefined,
    cityNeedsReview: Boolean(athlete.city) && athlete.cityCode == null,
    handicap: (role === 'head' ? headHandicap : heelHandicap) ?? 0,
    headHandicap,
    heelHandicap,
    ownerId: athlete.ownerId ?? undefined,
    ownerName: athlete.owner?.name ?? undefined,
  };
};

const bullsOf = (run: PersistedRun) => Math.min(3, Math.max(1, run.numberOfBulls)) as 1 | 2 | 3;
// A coluna averageTime tem 2 casas (arredonda); a média exibida e classificada vem do total, que é exato.
const averageOf = (run: PersistedRun) => (run.totalTime === null || run.isNt ? null : Number(run.totalTime) / bullsOf(run));

export const mapPersistedRuns = (runs: PersistedRun[]): Run[] => {
  const averages = new Map(runs.map((run) => [run.id, averageOf(run)]));
  return runs.map((run) => mapRun(run, averages));
};

function mapRun(run: PersistedRun, averages: Map<string, number | null>): Run {
  const headGroup = run.headGroup ?? '?';
  const heelGroup = run.heelGroup ?? '?';
  const persistedTimes = new Map(run.times.map((time) => [time.bullNumber, time]));
  const boiTime = (bullNumber: number) => persistedTimes.get(bullNumber);
  const first = boiTime(1);
  const second = boiTime(2);
  const third = boiTime(3);
  const isFinal = run.stage === 'FINAL';
  const media = averageOf(run);
  const qualifyingAverage = isFinal && run.qualifyingRunId ? averages.get(run.qualifyingRunId) ?? null : null;
  return {
    id: run.id,
    numero: run.runNumber,
    fase: run.phase,
    faseLabel: isFinal ? 'Final' : `Fase ${run.phase}: Cabeceiros ${headGroup} × Pezeiros ${heelGroup}`,
    bateria: run.battery,
    bateriaLabel: isFinal ? 'Final' : `Bateria ${run.battery}`,
    cruzamento: isFinal ? 'Final' : `${headGroup} × ${heelGroup}`,
    rodada: run.round,
    cabeceiro: toCompetitor(run.headAthlete, 'head'),
    pezeiro: toCompetitor(run.heelAthlete, 'heel'),
    cabeceiroGrupo: headGroup,
    pezeiroGrupo: heelGroup,
    shc: Number(run.combinedHandicap),
    bois: bullsOf(run),
    times: {
      boi1: first?.timeSeconds === null || first?.timeSeconds === undefined ? '' : String(first.timeSeconds),
      boi2: second?.timeSeconds === null || second?.timeSeconds === undefined ? '' : String(second.timeSeconds),
      boi3: third?.timeSeconds === null || third?.timeSeconds === undefined ? '' : String(third.timeSeconds),
      boi1Nt: first?.isNt ?? false,
      boi2Nt: second?.isNt ?? false,
      boi3Nt: third?.isNt ?? false,
    },
    totalTime: run.totalTime === null ? null : Number(run.totalTime),
    mediaFinal: media,
    isNt: run.isNt,
    ...(isFinal ? {
      etapa: 'FINAL' as const,
      classificatoriaId: run.qualifyingRunId ?? undefined,
      mediaClassificatoria: qualifyingAverage,
      resultadoFinal: media === null || qualifyingAverage === null ? null : finalResult(qualifyingAverage, media),
    } : {}),
  };
}

const statusLabels: Record<DbEventStatus, EventSummary['status']> = {
  DRAFT: 'ABERTA',
  OPEN: 'ABERTA',
  DRAWN: 'SORTEADA',
  IN_PROGRESS: 'EM ANDAMENTO',
  FINISHED: 'FINALIZADA',
  CANCELLED: 'CANCELADA',
};

export const eventStatusLabel = (status: DbEventStatus): EventSummary['status'] => statusLabels[status];

export const toEventSummary = (event: PersistedEvent): EventSummary => ({
  id: event.id,
  name: event.name,
  date: new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(event.eventDate)),
  isoDate: new Date(event.eventDate).toISOString().slice(0, 10),
  format: 'Todos x Todos',
  arena: event.arena.name,
  status: eventStatusLabel(event.status),
  registeredAthletes: event._count.registrations,
  runs: event._count.draws,
  steward: event.createdBy.name ?? undefined,
  ownerId: event.createdBy.id,
  ownerName: event.createdBy.name ?? event.createdBy.email,
});

export const toArenaOption = (arena: {
  id: string;
  name: string;
  city: string;
  state: string;
  cityCode?: number | null;
  ownerId?: string | null;
  owner?: { name: string | null } | null;
}): ArenaOption => ({
  id: arena.id,
  name: arena.name,
  city: arena.city,
  state: arena.state,
  ...(arena.cityCode != null ? { cityCode: arena.cityCode } : {}),
  ...(arena.ownerId ? { ownerId: arena.ownerId } : {}),
  ...(arena.owner ? { ownerName: arena.owner.name } : {}),
});

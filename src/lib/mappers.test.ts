import { describe, expect, it } from 'vitest';
import { eventStatusLabel, mapPersistedRuns, toCompetitor, toEventSummary } from './mappers';
import type { PersistedAthlete, PersistedRun } from './mappers';

const athleteFixture = (over: Partial<PersistedAthlete> = {}): PersistedAthlete => ({
  id: 'a1', registrationNo: null, name: 'Fulano', city: null, headHandicap: '3', heelHandicap: '2', ...over,
});

const persistedRunFixture = (over: Partial<PersistedRun> = {}): PersistedRun => ({
  id: 'r1', runNumber: 1, phase: 1, round: 1, battery: 1, headGroup: 'A', heelGroup: 'B',
  combinedHandicap: '5', numberOfBulls: 3, totalTime: null, averageTime: null, isNt: false,
  headAthlete: athleteFixture({ id: 'h' }), heelAthlete: athleteFixture({ id: 'p' }), times: [], ...over,
});

describe('mappers', () => {
  it('traduz status de prova', () => {
    expect(eventStatusLabel('DRAFT')).toBe('ABERTA');
    expect(eventStatusLabel('OPEN')).toBe('ABERTA');
    expect(eventStatusLabel('IN_PROGRESS')).toBe('EM ANDAMENTO');
  });

  it('mapeia corridas persistidas', () => {
    const [run] = mapPersistedRuns([persistedRunFixture({ numberOfBulls: 2, times: [{ bullNumber: 1, timeSeconds: '8.12', isNt: false }] })]);
    expect(run.bois).toBe(2);
    expect(run.times.boi1).toBe('8.12');
    expect(run.times.boi2).toBe('');
    expect(run.faseLabel).toBe('Fase 1: Cabeceiros A × Pezeiros B');
  });

  it('média vem do total exato, não da coluna arredondada', () => {
    const [run] = mapPersistedRuns([persistedRunFixture({ numberOfBulls: 2, totalTime: '19.35', averageTime: '9.68' })]);
    expect(run.mediaFinal).toBe(9.675);
    const [nt] = mapPersistedRuns([persistedRunFixture({ totalTime: null, isNt: true })]);
    expect(nt.mediaFinal).toBeNull();
  });

  it('corrida da final traz a média da classificatória e o resultado', () => {
    const qualifying = persistedRunFixture({ id: 'q', numberOfBulls: 2, totalTime: '19.35' });
    const final = persistedRunFixture({ id: 'f', runNumber: 9, numberOfBulls: 1, totalTime: '8.32', stage: 'FINAL', qualifyingRunId: 'q' });
    const [q, f] = mapPersistedRuns([qualifying, final]);
    expect(q.etapa).toBeUndefined();
    expect(f).toMatchObject({ etapa: 'FINAL', classificatoriaId: 'q', mediaClassificatoria: 9.675, faseLabel: 'Final', bateriaLabel: 'Final' });
    expect(f.resultadoFinal).toBeCloseTo(8.9975);
    const [, pending] = mapPersistedRuns([qualifying, { ...final, totalTime: null }]);
    expect(pending.resultadoFinal).toBeNull();
  });

  it('escolhe o handicap pelo papel', () => {
    expect(toCompetitor(athleteFixture({ headHandicap: '3.5', heelHandicap: '2' }), 'heel').handicap).toBe(2);
    expect(toCompetitor(athleteFixture({ headHandicap: '3.5', heelHandicap: '2' })).handicap).toBe(3.5);
  });

  it('handicap ausente vira undefined e conta 0 no papel correspondente', () => {
    const head = toCompetitor(athleteFixture({ headHandicap: null, heelHandicap: '2' }));
    expect(head).toMatchObject({ handicap: 0, headHandicap: undefined, heelHandicap: 2 });
    const heel = toCompetitor(athleteFixture({ headHandicap: '3', heelHandicap: null }), 'heel');
    expect(heel).toMatchObject({ handicap: 0, headHandicap: 3, heelHandicap: undefined });
    expect(toCompetitor(athleteFixture({ headHandicap: '3', heelHandicap: null })).handicap).toBe(3);
  });

  it('resume a prova para a interface', () => {
    const summary = toEventSummary({
      id: 'e1', name: 'Prova', eventDate: '2026-05-10T12:00:00Z', status: 'DRAWN',
      arena: { name: 'Lagoa' }, createdBy: { id: 'u1', name: null, email: 'a@b.c' },
      _count: { registrations: 4, draws: 1 },
    });
    expect(summary).toMatchObject({ status: 'SORTEADA', arena: 'Lagoa', registeredAthletes: 4, runs: 1, ownerName: 'a@b.c', format: 'Todos x Todos' });
    expect(summary.steward).toBeUndefined();
  });

  it('toEventSummary traz isoDate e data dd/mm/aaaa em UTC', () => {
    const summary = toEventSummary({
      id: 'e1', name: 'Prova', eventDate: new Date('2026-12-05T12:00:00Z'), status: 'OPEN',
      arena: { name: 'Lagoa' }, createdBy: { id: 'u1', name: 'Ana', email: 'a@b.c' },
      _count: { registrations: 0, draws: 0 },
    });
    expect(summary.isoDate).toBe('2026-12-05');
    expect(summary.date).toBe('05/12/2026');
  });

  it('toCompetitor mapeia apelido, estado, clube e cidade', () => {
    const c = toCompetitor(athleteFixture({ nickname: 'Zeca', state: 'GO', club: 'Lagoa', city: 'Caiapônia', cityCode: 5204409 }));
    expect(c).toMatchObject({ apelido: 'Zeca', estado: 'GO', clube: 'Lagoa', cityCode: 5204409, cityNeedsReview: false });
  });

  it('sinaliza cidade em texto sem código para revisão', () => {
    expect(toCompetitor(athleteFixture({ city: 'Algum Lugar' })).cityNeedsReview).toBe(true);
    expect(toCompetitor(athleteFixture({ city: null })).cityNeedsReview).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { finalResult, parseCutTime, rankFinal, selectFinalists, timeToBeat } from './final';

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('selectFinalists', () => {
  const entries = [
    { id: 'a', average: 8.5 },
    { id: 'b', average: null },
    { id: 'c', average: 10.25 },
    { id: 'd', average: 9.675 },
    { id: 'e', average: 12 },
  ];

  it('sem corte: todos com tempo vão à final, da pior para a melhor média', () => {
    const { finalists, outOfCut, noScore } = selectFinalists(entries, null);
    expect(finalists.map((e) => e.id)).toEqual(['e', 'c', 'd', 'a']);
    expect(outOfCut).toEqual([]);
    expect(noScore.map((e) => e.id)).toEqual(['b']);
  });

  it('com corte: média até o corte entra; acima fica fora do corte', () => {
    const { finalists, outOfCut } = selectFinalists(entries, 10.25);
    expect(finalists.map((e) => e.id)).toEqual(['c', 'd', 'a']);
    expect(outOfCut.map((e) => e.id)).toEqual(['e']);
  });

  it('o corte compara a média cortada, sem arredondar para baixo do corte', () => {
    // 29,03 / 3 = 9,6766… → 9,676: passa num corte de 9,676 e não num de 9,675.
    expect(selectFinalists([{ id: 'x', average: 29.03 / 3 }], 9.676).finalists).toHaveLength(1);
    expect(selectFinalists([{ id: 'x', average: 29.03 / 3 }], 9.675).finalists).toHaveLength(0);
  });

  it('empate na média: a ordem entre os empatados é sorteada', () => {
    const tied = [{ id: 'p', average: 9 }, { id: 'q', average: 9 }, { id: 'r', average: 9 }, { id: 's', average: 11 }];
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => selectFinalists(tied, null, seeded(seed)).finalists.map((e) => e.id).join('')));
    expect(orders.size).toBeGreaterThan(1);
    for (const order of orders) expect(order[0]).toBe('s');
  });
});

describe('resultado e tempo para bater', () => {
  it('resultado = (média + tempo da final) ÷ 2', () => {
    expect(finalResult(9.675, 8.32)).toBeCloseTo(8.9975);
  });

  it('tempo para bater é o que empata com o líder', () => {
    expect(finalResult(10, timeToBeat(8.5, 10))).toBe(8.5);
    expect(timeToBeat(8.5, 10)).toBe(7);
  });
});

describe('rankFinal', () => {
  it('menor resultado primeiro, empate na mesma posição, depois pendentes e NT', () => {
    const runs = [
      { id: '1', numero: 10, resultadoFinal: 9.1 },
      { id: '2', numero: 11, isNt: true, resultadoFinal: null },
      { id: '3', numero: 12, resultadoFinal: 8.5 },
      { id: '4', numero: 13, resultadoFinal: 9.1 },
      { id: '5', numero: 14, resultadoFinal: null },
    ];
    const { ranked, pending, eliminated } = rankFinal(runs);
    expect(ranked.map((r) => [r.run.id, r.position])).toEqual([['3', 1], ['1', 2], ['4', 2]]);
    expect(pending.map((r) => r.id)).toEqual(['5']);
    expect(eliminated.map((r) => r.id)).toEqual(['2']);
  });
});

describe('parseCutTime', () => {
  it('vazio = sem corte; aceita vírgula; inválido = NaN', () => {
    expect(parseCutTime(' ')).toBeNull();
    expect(parseCutTime('9,5')).toBe(9.5);
    expect(parseCutTime('abc')).toBeNaN();
    expect(parseCutTime('0')).toBeNaN();
  });
});

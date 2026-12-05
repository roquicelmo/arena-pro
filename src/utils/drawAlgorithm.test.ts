import { describe, expect, it } from 'vitest';
import type { Competitor, DrawConfig } from '../types/roping';
import { calculateRunTotal, executeGroupCrossDraw, shuffle } from './drawAlgorithm';

/** Gerador determinístico (mulberry32) para testar o sorteio com semente fixa. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const athletes = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `${prefix}${i}`, nome: `${prefix.toUpperCase()} ${i}`, handicap: 1 + (i % 4) * 0.5 })) as Competitor[];

const cabs = athletes('c', 8);
const pezs = athletes('p', 8);
const config = { numGroups: 2, minGap: 3, balanceGroups: false } as DrawConfig;
const pairs = (runs: { cabeceiro: { id: string }; pezeiro: { id: string } }[]) => runs.map((r) => `${r.cabeceiro.id}-${r.pezeiro.id}`);

describe('shuffle', () => {
  it('devolve os mesmos itens sem mexer no original', () => {
    const items = [1, 2, 3, 4, 5];
    const result = shuffle(items, seeded(1));
    expect([...result].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('executeGroupCrossDraw', () => {
  it('mesma semente = mesmo sorteio', () => {
    expect(pairs(executeGroupCrossDraw(cabs, pezs, config, seeded(7)).runs)).toEqual(pairs(executeGroupCrossDraw(cabs, pezs, config, seeded(7)).runs));
  });

  it('refazer com as mesmas inscrições muda as duplas e a ordem', () => {
    const first = pairs(executeGroupCrossDraw(cabs, pezs, config, seeded(1)).runs);
    const second = pairs(executeGroupCrossDraw(cabs, pezs, config, seeded(2)).runs);
    expect(second).not.toEqual(first);
  });

  it.each([false, true])('com equilíbrio=%s varia os grupos e mantém todas as combinações da fase', (balanceGroups) => {
    const cfg = { ...config, balanceGroups };
    const draws = [1, 2, 3, 4, 5].map((seed) => executeGroupCrossDraw(cabs, pezs, cfg, seeded(seed)));
    for (const { runs } of draws) {
      // 2 grupos de 4 × 4, cruzando todos com todos: 8 × 8 = 64 corridas, sem repetir dupla.
      expect(runs).toHaveLength(64);
      expect(new Set(pairs(runs)).size).toBe(64);
    }
    const orders = new Set(draws.map(({ runs }) => pairs(runs).join(',')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('atleta nas duas listas nunca faz dupla consigo mesmo', () => {
    const both = { id: 'x', nome: 'X', handicap: 2 } as Competitor;
    for (const seed of [1, 2, 3, 4, 5]) {
      const { runs } = executeGroupCrossDraw([...cabs, both], [...pezs, both], config, seeded(seed));
      expect(runs.filter((r) => r.cabeceiro.id === r.pezeiro.id)).toEqual([]);
    }
  });
});

describe('calculateRunTotal', () => {
  const base = { bois: 1, times: { boi1: '', boi2: '', boi3: '', boi1Nt: false, boi2Nt: false, boi3Nt: false } };
  it('lê o tempo digitado com vírgula (9,68 não vira 9)', () => {
    const r = calculateRunTotal({ ...base, times: { ...base.times, boi1: '9,68' } } as never);
    expect(r.mediaFinal).toBe(9.68);
  });
  it('não arredonda a média', () => {
    const two = calculateRunTotal({ ...base, bois: 2, times: { ...base.times, boi1: '9,68', boi2: '9,67' } } as never);
    expect(two).toMatchObject({ totalTime: 19.35, mediaFinal: 9.675 });
    const three = calculateRunTotal({ ...base, bois: 3, times: { ...base.times, boi1: '8,12', boi2: '9,01', boi3: '7,49' } } as never);
    expect(three.totalTime).toBe(24.62);
    expect(three.mediaFinal).toBeCloseTo(8.2066666, 6);
  });
});

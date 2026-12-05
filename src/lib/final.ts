import { shuffle } from '../utils/drawAlgorithm';
import { truncateThousandths } from './average';

/**
 * Regras da final (pedido do cliente, 2026-12-05):
 * - vai à final toda corrida da classificatória com tempo completo; com tempo de corte,
 *   só as de média até o corte. NT e corridas sem tempo ficam "sem aproveitamento";
 * - a final corre da menor para a maior média; empate na média = ordem sorteada;
 * - cada dupla corre 1 boi; resultado = (média da classificatória + tempo da final) ÷ 2,
 *   menor vence; NT na final fica atrás de todos;
 * - empate na final é resolvido no papel (o sistema só mostra a mesma posição);
 * - "tempo para bater" = tempo que a dupla precisa fazer para passar o 1º colocado.
 * Médias comparadas em milésimos cortados (nunca arredondados), como são exibidas.
 */

export interface QualifyingEntry {
  id: string;
  /** Média da classificatória; null = NT ou sem tempo completo. */
  average: number | null;
}

const key = (n: number) => truncateThousandths(n);

/** Separa finalistas (já na ordem de entrada da final), fora do corte e sem aproveitamento. */
export function selectFinalists<T extends QualifyingEntry>(entries: T[], cutTime: number | null, random: () => number = Math.random) {
  const withTime = entries.filter((e): e is T & { average: number } => e.average !== null && Number.isFinite(e.average));
  const noScore = entries.filter((e) => e.average === null || !Number.isFinite(e.average));
  const cutKey = cutTime === null ? null : Math.round(cutTime * 1000);
  const inCut = withTime.filter((e) => cutKey === null || key(e.average) <= cutKey);
  const outOfCut = withTime.filter((e) => cutKey !== null && key(e.average) > cutKey);
  // Embaralha e depois ordena (sort estável): empates ficam em ordem sorteada.
  const finalists = shuffle(inCut, random).sort((a, b) => key(a.average) - key(b.average));
  return { finalists, outOfCut, noScore };
}

/** Resultado da final: (média da classificatória + tempo da final) ÷ 2. */
export const finalResult = (qualifyingAverage: number, finalTime: number) => (qualifyingAverage + finalTime) / 2;

/** Tempo que a dupla precisa fazer na final para empatar com o líder; para passar, tem de ser menor. */
export const timeToBeat = (leaderResult: number, qualifyingAverage: number) => 2 * leaderResult - qualifyingAverage;

export interface FinalEntry {
  id: string;
  numero: number;
  isNt?: boolean;
  resultadoFinal?: number | null;
}

/** Classificação da final: com resultado (menor primeiro, empate = mesma posição), depois pendentes e NT. */
export function rankFinal<T extends FinalEntry>(runs: T[]) {
  const done = runs.filter((r) => !r.isNt && r.resultadoFinal !== null && r.resultadoFinal !== undefined)
    .sort((a, b) => key(a.resultadoFinal as number) - key(b.resultadoFinal as number) || a.numero - b.numero);
  const ranked = done.map((run, i) => {
    let position = i + 1;
    if (i > 0 && key(done[i - 1].resultadoFinal as number) === key(run.resultadoFinal as number)) {
      // Empate: repete a posição de quem está acima (desempate fica no papel).
      for (let j = i - 1; j >= 0 && key(done[j].resultadoFinal as number) === key(run.resultadoFinal as number); j--) position = j + 1;
    }
    return { run, position };
  });
  const byNumber = (a: T, b: T) => a.numero - b.numero;
  return {
    ranked,
    pending: runs.filter((r) => !r.isNt && (r.resultadoFinal === null || r.resultadoFinal === undefined)).sort(byNumber),
    eliminated: runs.filter((r) => r.isNt).sort(byNumber),
  };
}

/** Converte o tempo de corte digitado ("9,5", "") em número; vazio = sem corte; inválido = NaN. */
export function parseCutTime(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : Number.NaN;
}

export const isFinalRun = (run: { etapa?: string }) => run.etapa === 'FINAL';

/**
 * Corridas da etapa em andamento: depois de fechada a classificatória, só as da final
 * (as da classificatória sem tempo ficaram sem aproveitamento e não são "atuais").
 */
export function activeStageRuns<T extends { etapa?: string }>(runs: T[]): T[] {
  const finals = runs.filter(isFinalRun);
  return finals.length ? finals : runs;
}

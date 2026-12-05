import type { Run } from '../types/roping';
import { activeStageRuns } from './final';

/** Corrida encerrada: NT ou com total. */
export const isRunDone = (run: Run) => run.isNt || (run.totalTime !== null && run.totalTime !== undefined);

/** Corrida atual = a primeira (por número) sem total e sem NT da etapa em andamento (regra da locução). */
export function currentRunId(runs: Run[]): string | null {
  return [...activeStageRuns(runs)].sort((a, b) => a.numero - b.numero).find((run) => !isRunDone(run))?.id ?? null;
}

/** Números da etapa em andamento: concluídas (com média), NT, restantes e melhor média (na final, melhor tempo). */
export function trackStats(allRuns: Run[]) {
  const runs = activeStageRuns(allRuns);
  const completed = runs.filter((r) => !r.isNt && r.mediaFinal !== null && r.mediaFinal !== undefined);
  const nt = runs.filter((r) => r.isNt).length;
  const best = completed.length ? Math.min(...completed.map((r) => r.mediaFinal as number)) : null;
  return { completed: completed.length, nt, remaining: runs.length - completed.length - nt, best, total: runs.length, final: runs !== allRuns };
}

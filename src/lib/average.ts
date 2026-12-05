/**
 * Médias sem arredondamento. Os tempos têm 2 casas, então o total é exato e a
 * média (total ÷ bois) é calculada a partir dele, nunca de um valor já arredondado.
 */

/** Converte o tempo digitado ("9,68", "9.68", "") em número; vazio ou inválido = null. */
export function parseTime(value: string | undefined | null): number | null {
  if (!value || value.trim() === '') return null;
  const n = Number(value.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Média exata da corrida: total ÷ número de bois. */
export const runAverage = (total: number | null | undefined, bulls: number): number | null =>
  total === null || total === undefined ? null : total / bulls;

/**
 * Milésimos SEM arredondar: corta o que passa da 3ª casa (só acontece na média de
 * 3 bois, que pode ser dízima). O ruído de ponto flutuante (9,675 × 1000 =
 * 9674,9999…) é limpo antes do corte.
 */
export const truncateThousandths = (n: number) => Math.trunc(Math.round(n * 1e6) / 1e3);

/** Valor cortado na 3ª casa, para planilhas. */
export const truncateTo3 = (n: number) => truncateThousandths(n) / 1000;

/** Tempo ou média em pt-BR sem arredondar: no mínimo 2 casas, a 3ª só quando existe (9,68 · 9,675). */
export function formatTime(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  const thousandths = truncateThousandths(Math.abs(n));
  const sign = n < 0 ? '-' : '';
  const integer = Math.trunc(thousandths / 1000);
  const decimals = String(thousandths % 1000).padStart(3, '0').replace(/0$/, '');
  return `${sign}${integer},${decimals}`;
}

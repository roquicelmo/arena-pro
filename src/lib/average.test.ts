import { describe, expect, it } from 'vitest';
import { formatTime, parseTime, runAverage, truncateTo3 } from './average';

describe('parseTime', () => {
  it('aceita vírgula e ponto', () => {
    expect(parseTime('9,68')).toBe(9.68);
    expect(parseTime('9.68')).toBe(9.68);
    expect(parseTime(' ')).toBeNull();
    expect(parseTime('abc')).toBeNull();
  });
});

describe('formatTime (sem arredondar)', () => {
  it('mostra 2 casas e a 3ª só quando existe', () => {
    expect(formatTime(9.68)).toBe('9,68');
    expect(formatTime(9)).toBe('9,00');
    expect(formatTime(9.675)).toBe('9,675');
    expect(formatTime(null)).toBe('—');
  });

  it('nunca arredonda para cima: corta na 3ª casa', () => {
    // (8,12 + 9,01 + 7,50) / 3 = 8,21 exatos; (8,12 + 9,01 + 7,49) / 3 = 8,20666…
    expect(formatTime(runAverage(24.62, 3))).toBe('8,206');
    expect(formatTime(runAverage(24.63, 3))).toBe('8,21');
    expect(formatTime(9.999)).toBe('9,999');
  });

  it('limpa o ruído de ponto flutuante antes de cortar', () => {
    expect(formatTime(runAverage(19.35, 2))).toBe('9,675');
    expect(formatTime(0.1 + 0.2)).toBe('0,30');
  });
});

describe('truncateTo3', () => {
  it('corta sem arredondar', () => {
    expect(truncateTo3(8.2066666)).toBe(8.206);
    expect(truncateTo3(19.35 / 2)).toBe(9.675);
  });
});

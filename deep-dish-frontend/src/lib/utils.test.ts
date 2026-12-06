import { describe, it, expect } from 'vitest';
import { formatEspera } from './utils';

/**
 * O defeito que originou este helper: as telas de fila mostravam o
 * `horario_reserva` da Fila, que e a JANELA de hora cheia. Quem entrava as
 * 20:56 lia "20:00" e achava que o sistema errou a hora; no painel, todo mundo
 * da mesma hora aparecia com o mesmo horario.
 */
describe('formatEspera', () => {
  const agora = new Date('2026-12-03T23:58:00Z');

  it('conta a partir da chegada real, nao da janela da fila', () => {
    // 20:56 BRT = 23:56 UTC. A janela seria 23:00 UTC ("20:00" na tela).
    expect(formatEspera('2026-12-03T23:56:00Z', agora)).toBe('há 2 min');
  });

  it('acabou de entrar vira "há 0 min", nao texto negativo', () => {
    expect(formatEspera('2026-12-03T23:58:00Z', agora)).toBe('há 0 min');
  });

  /** Relogio do aparelho adiantado nao pode produzir "há -3 min". */
  it('instante no futuro e tratado como zero', () => {
    expect(formatEspera('2026-12-04T00:01:00Z', agora)).toBe('há 0 min');
  });

  it('passa a horas depois de 60 minutos', () => {
    expect(formatEspera('2026-12-03T22:58:00Z', agora)).toBe('há 1h');
    expect(formatEspera('2026-12-03T22:38:00Z', agora)).toBe('há 1h20');
    // Minuto de um digito ganha zero a esquerda: "1h05", nao "1h5".
    expect(formatEspera('2026-12-03T22:53:00Z', agora)).toBe('há 1h05');
  });

  it('aceita o formato com espaco que o backend as vezes manda', () => {
    expect(formatEspera('2026-12-03 23:53:00Z', agora)).toBe('há 5 min');
  });
});

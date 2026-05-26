import { describe, it, expect } from 'vitest';
import { isInQuietHours } from '../../src/shared/domain/time.js';

describe('isInQuietHours', () => {
  it('возвращает true, когда время попадает в тихие часы (без перехода через полночь)', () => {
    const result = isInQuietHours(
      new Date('2026-05-21T10:00:00Z'),
      { startTime: '09:00', endTime: '17:00', timezone: 'UTC' },
    );
    expect(result).toBe(true);
  });

  it('возвращает false, когда время вне тихих часов (без перехода через полночь)', () => {
    const result = isInQuietHours(
      new Date('2026-05-21T08:00:00Z'),
      { startTime: '09:00', endTime: '17:00', timezone: 'UTC' },
    );
    expect(result).toBe(false);
  });

  it('обрабатывает переход через полночь (22:00-08:00)', () => {
    const result = isInQuietHours(
      new Date('2026-05-21T23:30:00Z'),
      { startTime: '22:00', endTime: '08:00', timezone: 'UTC' },
    );
    expect(result).toBe(true);
  });

  it('возвращает false днём, вне интервала перехода через полночь', () => {
    const result = isInQuietHours(
      new Date('2026-05-21T14:00:00Z'),
      { startTime: '22:00', endTime: '08:00', timezone: 'UTC' },
    );
    expect(result).toBe(false);
  });

  it('учитывает часовой пояс (18:00 UTC = 21:00 MSK, вне тихих часов)', () => {
    const result = isInQuietHours(
      new Date('2026-05-21T18:00:00Z'),
      { startTime: '22:00', endTime: '08:00', timezone: 'Europe/Moscow' },
    );
    expect(result).toBe(false);
  });

  it('возвращает true для времени в тихих часах с учётом смещения часового пояса', () => {
    const result = isInQuietHours(
      new Date('2026-05-21T19:00:00Z'),
      { startTime: '22:00', endTime: '08:00', timezone: 'Europe/Moscow' },
    );
    expect(result).toBe(true);
  });

  it('обрабатывает границу в начале тихих часов', () => {
    const result = isInQuietHours(
      new Date('2026-05-21T22:00:00Z'),
      { startTime: '22:00', endTime: '08:00', timezone: 'UTC' },
    );
    expect(result).toBe(true);
  });

  it('обрабатывает границу в конце тихих часов (не включая)', () => {
    const result = isInQuietHours(
      new Date('2026-05-22T08:00:00Z'),
      { startTime: '22:00', endTime: '08:00', timezone: 'UTC' },
    );
    expect(result).toBe(false);
  });
});

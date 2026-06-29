import { describe, it, expect } from 'vitest';
import { nextFire, isDue } from '../src/services/scheduler.service.js';

describe('nextFire', () => {
  it('returns the scheduled time when in the future', () => {
    const future = new Date('2030-01-01T09:00:00Z');
    expect(nextFire(future, 'once', new Date('2026-01-01'))?.toISOString()).toBe(future.toISOString());
  });

  it('returns null for a past one-off', () => {
    expect(nextFire(new Date('2020-01-01T09:00:00Z'), 'once', new Date('2026-01-01'))).toBeNull();
  });

  it('advances daily to the next future occurrence', () => {
    const anchor = new Date('2026-06-01T09:00:00Z');
    const from = new Date('2026-06-03T10:00:00Z');
    const next = nextFire(anchor, 'daily', from)!;
    expect(next.toISOString()).toBe('2026-06-04T09:00:00.000Z');
  });

  it('advances weekly preserving the weekday', () => {
    const anchor = new Date('2026-06-01T09:00:00Z'); // Monday
    const from = new Date('2026-06-10T00:00:00Z');
    const next = nextFire(anchor, 'weekly', from)!;
    expect(next.getUTCDay()).toBe(anchor.getUTCDay());
    expect(next.getTime()).toBeGreaterThan(from.getTime());
  });

  it('advances monthly', () => {
    const anchor = new Date('2026-01-15T09:00:00Z');
    const next = nextFire(anchor, 'monthly', new Date('2026-03-20T00:00:00Z'))!;
    expect(next.toISOString()).toBe('2026-04-15T09:00:00.000Z');
  });

  it('clamps a day-31 monthly anchor to the month length without drifting', () => {
    const anchor = new Date(2026, 0, 31, 9, 0, 0); // Jan 31
    const feb = nextFire(anchor, 'monthly', new Date(2026, 1, 15))!; // from Feb 15
    expect([feb.getMonth(), feb.getDate()]).toEqual([1, 28]); // clamped to Feb 28
    // crucially, the next occurrence returns to the 31st (computed from the anchor, no drift)
    const mar = nextFire(anchor, 'monthly', feb)!;
    expect([mar.getMonth(), mar.getDate()]).toEqual([2, 31]); // Mar 31
  });

  it('advancing from a fired occurrence yields a strictly later next fire (recurrence loop)', () => {
    const anchor = new Date(2026, 5, 1, 9, 0, 0); // Jun 1 09:00
    const fired = nextFire(anchor, 'daily', new Date(2026, 5, 3, 10, 0, 0))!; // Jun 4 09:00
    const next = nextFire(anchor, 'daily', fired)!;
    expect(next.getTime()).toBeGreaterThan(fired.getTime());
    expect(next.getDate()).toBe(fired.getDate() + 1);
  });
});

describe('isDue', () => {
  it('is due within the window', () => {
    const anchor = new Date('2026-06-01T09:00:00Z');
    const from = new Date('2026-06-01T08:59:30Z');
    expect(isDue(anchor, 'once', from, 60_000)).toBe(true);
  });
  it('is not due outside the window', () => {
    const anchor = new Date('2026-06-01T09:00:00Z');
    const from = new Date('2026-06-01T07:00:00Z');
    expect(isDue(anchor, 'once', from, 60_000)).toBe(false);
  });
});

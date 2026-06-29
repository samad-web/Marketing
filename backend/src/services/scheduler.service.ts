import type { Frequency } from '@poster/shared';

/**
 * Next-fire computation for the schedulable unit (a PosterSet). Pure + tested
 * (see tests/scheduler.test.ts). `from` defaults to now; returns null for a
 * 'once' set whose scheduled time has already passed.
 *
 * Occurrences are computed from the original anchor (not the previous step) so
 * month/year arithmetic never drifts — e.g. a Jan-31 monthly stays on the 31st
 * (clamped to month length where shorter) instead of collapsing to the 28th.
 */
export function nextFire(
  scheduledFor: Date,
  frequency: Frequency,
  from: Date = new Date(),
): Date | null {
  if (scheduledFor.getTime() > from.getTime()) return scheduledFor;

  switch (frequency) {
    case 'once':
      return null;
    case 'daily':
      return advanceFromAnchor(scheduledFor, from, (a, n) => addDays(a, n));
    case 'weekly':
      return advanceFromAnchor(scheduledFor, from, (a, n) => addDays(a, n * 7));
    case 'monthly':
      return advanceFromAnchor(scheduledFor, from, (a, n) => addMonths(a, n));
    case 'yearly':
      return advanceFromAnchor(scheduledFor, from, (a, n) => addMonths(a, n * 12));
    default:
      return null;
  }
}

/** Smallest n≥1 such that addN(anchor, n) is strictly after `from`. */
function advanceFromAnchor(anchor: Date, from: Date, addN: (a: Date, n: number) => Date): Date {
  let n = 1;
  let d = addN(anchor, n);
  while (d.getTime() <= from.getTime() && n < 1_000_000) {
    n += 1;
    d = addN(anchor, n);
  }
  return d;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/** Add months while clamping the day to the target month's length. */
function addMonths(d: Date, n: number): Date {
  const day = d.getDate();
  const r = new Date(d);
  r.setDate(1);
  r.setMonth(r.getMonth() + n);
  const daysInTargetMonth = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(day, daysInTargetMonth));
  return r;
}

/** Whether a set is due to fire within [from, from+windowMs]. */
export function isDue(
  scheduledFor: Date,
  frequency: Frequency,
  from: Date,
  windowMs: number,
): boolean {
  const next = nextFire(scheduledFor, frequency, new Date(from.getTime() - 1));
  if (!next) return false;
  return next.getTime() >= from.getTime() && next.getTime() <= from.getTime() + windowMs;
}

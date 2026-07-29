import cron from 'node-cron';
import { posterSetRepo, assetScheduleRepo } from '../repositories/index.js';
import { dispatchQueue, cachePruneQueue } from '../lib/queue.js';
import { occurrenceKey } from '../lib/crypto.js';
import { nextFire } from '../services/scheduler.service.js';
import { logger } from '../lib/logger.js';
import type { Frequency } from '@poster/shared';

const RECOVERY_WINDOW_MS = 30 * 60 * 1000; // 30 minutes: dispatch if <= this late

let cronTasks: Array<{ stop: () => void }> = [];

/**
 * node-cron tick: every minute, enqueue any poster set due now (or overdue from
 * a missed tick), then advance its nextFireAt to the following occurrence
 * (null when a 'once' set is exhausted). Jobs are idempotent — job id =
 * setId + occurrence timestamp — so the same occurrence never dispatches twice.
 *
 * Schedule Recovery (Phase 3):
 * - If <= 30 min late: dispatch immediately (recover missed send)
 * - If > 30 min late: skip sending (mark missed, advance schedule)
 * - Never block cron, never duplicate occurrences
 */
export function startCron() {
  // Track all cron tasks for graceful shutdown
  const dispatchTask = cron.schedule('* * * * *', async () => {
    const now = new Date();
    const due = await posterSetRepo.due(new Date(now.getTime() + 60_000));
    for (const set of due) {
      if (!set.nextFireAt) continue;
      const ts = set.nextFireAt.getTime();
      const latenessMs = now.getTime() - ts;

      // Schedule Recovery: detect missed schedules from downtime
      if (latenessMs > RECOVERY_WINDOW_MS) {
        // >30 min late: skip sending, mark missed, advance schedule
        logger.warn('Missed schedule (>30 min late)', {
          setId: set.id,
          scheduledFor: set.nextFireAt.toISOString(),
          latenessMs,
        });
        // Advance to next occurrence without dispatching
        const anchor = set.scheduledFor ?? set.nextFireAt;
        const next = nextFire(anchor, set.frequency as Frequency, set.nextFireAt);
        await posterSetRepo.setNextFire(set.id, next);
        continue;
      }

      // <=30 min late: recover by dispatching immediately
      if (latenessMs > 60_000) {
        // 1-30 min late: log recovery
        logger.info('Recovered schedule (<=30 min late)', {
          setId: set.id,
          scheduledFor: set.nextFireAt.toISOString(),
          latenessMs,
        });
      }

      try {
        // Task 5: Dispatch Reliability - increased to 3 attempts
        await dispatchQueue.add(
          'dispatch',
          { posterSetId: set.id, occurrenceTs: ts },
          { jobId: occurrenceKey(set.id, ts), attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
        );
        // advance to the occurrence strictly after the one we just fired
        const anchor = set.scheduledFor ?? set.nextFireAt;
        const next = nextFire(anchor, set.frequency as Frequency, set.nextFireAt);
        await posterSetRepo.setNextFire(set.id, next);
      } catch (err) {
        logger.error('Failed to enqueue due set', { setId: set.id, err: String(err) });
      }
    }

    // Drive-asset schedules (the view-from-Drive + send workflow)
    const dueAssets = await assetScheduleRepo.due(new Date(now.getTime() + 60_000));
    for (const sched of dueAssets) {
      if (!sched.nextFireAt) continue;
      const ts = sched.nextFireAt.getTime();
      const latenessMs = now.getTime() - ts;

      // Schedule Recovery: detect missed schedules from downtime
      if (latenessMs > RECOVERY_WINDOW_MS) {
        // >30 min late: skip sending, mark missed, advance schedule
        logger.warn('Missed asset schedule (>30 min late)', {
          scheduleId: sched.id,
          scheduledFor: sched.nextFireAt.toISOString(),
          latenessMs,
        });
        // Advance to next occurrence without dispatching
        const anchor = sched.scheduledFor ?? sched.nextFireAt;
        const next = nextFire(anchor, sched.frequency as Frequency, sched.nextFireAt);
        await assetScheduleRepo.setNextFire(sched.id, next);
        continue;
      }

      // <=30 min late: recover by dispatching immediately
      if (latenessMs > 60_000) {
        // 1-30 min late: log recovery
        logger.info('Recovered asset schedule (<=30 min late)', {
          scheduleId: sched.id,
          scheduledFor: sched.nextFireAt.toISOString(),
          latenessMs,
        });
      }

      try {
        // Task 5: Dispatch Reliability - increased to 3 attempts
        await dispatchQueue.add(
          'dispatch',
          { assetScheduleId: sched.id, occurrenceTs: ts },
          { jobId: occurrenceKey(sched.id, ts), attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
        );
        const anchor = sched.scheduledFor ?? sched.nextFireAt;
        const next = nextFire(anchor, sched.frequency as Frequency, sched.nextFireAt);
        await assetScheduleRepo.setNextFire(sched.id, next);
      } catch (err) {
        logger.error('Failed to enqueue due asset schedule', { scheduleId: sched.id, err: String(err) });
      }
    }
  });

  cronTasks.push(dispatchTask);

  // Cache prune — hourly (enqueued as background job, non-blocking)
  const pruneTask = cron.schedule('0 * * * *', async () => {
    try {
      await cachePruneQueue.add(
        'prune',
        { reason: 'scheduled hourly' },
        { jobId: `cache-prune-${Date.now()}`, removeOnComplete: { age: 3600 } }, // keep for 1 hour
      );
      logger.info('cache prune job enqueued');
    } catch (err) {
      logger.error('failed to enqueue cache prune job', { err: String(err) });
    }
  });

  cronTasks.push(pruneTask);

  logger.info('Cron scheduler started');
}

/**
 * Stop all cron jobs gracefully during shutdown
 */
export async function stopCron(): Promise<void> {
  logger.info('Stopping cron tasks', { count: cronTasks.length });
  for (const task of cronTasks) {
    task.stop();
  }
  cronTasks = [];
  logger.info('All cron tasks stopped');
}

import cron from 'node-cron';
import { posterSetRepo, assetScheduleRepo } from '../repositories/index.js';
import { dispatchQueue } from '../lib/queue.js';
import { occurrenceKey } from '../lib/crypto.js';
import { nextFire } from '../services/scheduler.service.js';
import * as cache from '../services/cache.service.js';
import { logger } from '../lib/logger.js';
import type { Frequency } from '@poster/shared';

/**
 * node-cron tick: every minute, enqueue any poster set due now (or overdue from
 * a missed tick), then advance its nextFireAt to the following occurrence
 * (null when a 'once' set is exhausted). Jobs are idempotent — job id =
 * setId + occurrence timestamp — so the same occurrence never dispatches twice.
 */
export function startCron() {
  cron.schedule('* * * * *', async () => {
    const now = new Date();
    const due = await posterSetRepo.due(new Date(now.getTime() + 60_000));
    for (const set of due) {
      if (!set.nextFireAt) continue;
      const ts = set.nextFireAt.getTime();
      try {
        await dispatchQueue.add(
          'dispatch',
          { posterSetId: set.id, occurrenceTs: ts },
          { jobId: occurrenceKey(set.id, ts), attempts: 1 },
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
      try {
        await dispatchQueue.add(
          'dispatch',
          { assetScheduleId: sched.id, occurrenceTs: ts },
          { jobId: occurrenceKey(sched.id, ts), attempts: 1 },
        );
        const anchor = sched.scheduledFor ?? sched.nextFireAt;
        const next = nextFire(anchor, sched.frequency as Frequency, sched.nextFireAt);
        await assetScheduleRepo.setNextFire(sched.id, next);
      } catch (err) {
        logger.error('Failed to enqueue due asset schedule', { scheduleId: sched.id, err: String(err) });
      }
    }
  });

  // cache prune — hourly (fire-and-forget to avoid blocking)
  cron.schedule('0 * * * *', () => {
    cache.prune()
      .then((removed) => {
        if (removed) logger.info('cache pruned', { removed });
      })
      .catch((err) => {
        logger.error('cache prune failed', { err: String(err) });
      });
  });

  logger.info('Cron scheduler started');
}

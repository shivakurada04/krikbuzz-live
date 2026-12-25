import { Op } from 'sequelize';
import { OutboxEvent } from '../models';
import { publishMatchEvent } from './bus';
import { logger } from '../utils/logger';

let reconcileTimer: NodeJS.Timeout | null = null;

export async function flushOutboxEvents(): Promise<number> {
  const pending = await OutboxEvent.findAll({
    where: { published_at: { [Op.is]: null } },
    order: [['id', 'ASC']],
    limit: 100,
  });

  let count = 0;
  for (const evt of pending) {
    try {
      const payload = JSON.parse(evt.payload);
      const channelType =
        evt.event_type === 'ball'
          ? 'balls'
          : evt.event_type === 'chat'
            ? 'chat'
            : 'events';
      await publishMatchEvent(evt.match_id, channelType, payload);
      await evt.update({ published_at: new Date() });
      count += 1;
    } catch (err) {
      logger.warn('Outbox flush item failed', {
        outboxId: evt.id,
        error: (err as Error).message,
      });
    }
  }
  return count;
}

export function startOutboxReconciler(intervalMs = 5000): void {
  if (reconcileTimer) return;
  reconcileTimer = setInterval(() => {
    flushOutboxEvents().catch((err) => {
      logger.warn('Outbox reconciler error', { error: err.message });
    });
  }, intervalMs);
}

export function stopOutboxReconciler(): void {
  if (reconcileTimer) {
    clearInterval(reconcileTimer);
    reconcileTimer = null;
  }
}

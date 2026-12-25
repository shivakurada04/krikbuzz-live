import { Queue } from 'bullmq';
import { env } from '../config/env';

let commentaryQueue: Queue | null = null;
let inningsSummaryQueue: Queue | null = null;

function getBullConnection() {
  return {
    host: env.redisHost,
    port: env.redisPort,
  };
}

export function getCommentaryQueue(): Queue | null {
  if (process.env.NODE_ENV === 'test') return null;
  if (!commentaryQueue) {
    commentaryQueue = new Queue('commentary-generation', {
      connection: getBullConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 500,
        removeOnFail: 200,
      },
    });
  }
  return commentaryQueue;
}

export function getInningsSummaryQueue(): Queue | null {
  if (process.env.NODE_ENV === 'test') return null;
  if (!inningsSummaryQueue) {
    inningsSummaryQueue = new Queue('innings-summary', {
      connection: getBullConnection(),
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    });
  }
  return inningsSummaryQueue;
}

export async function enqueueCommentaryJob(data: {
  ballId: number;
  matchId: string;
  seq: number;
  batsman: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: string;
  isWicket: boolean;
  wicketType: string;
  score: string;
}): Promise<void> {
  const queue = getCommentaryQueue();
  if (!queue) return;
  await queue.add(`ball-${data.ballId}`, data, { jobId: `ball-${data.ballId}` });
}

export async function enqueueInningsSummaryJob(data: {
  inningsId: number;
  matchId: string;
}): Promise<void> {
  const queue = getInningsSummaryQueue();
  if (!queue) return;
  await queue.add(`innings-${data.inningsId}`, data, { jobId: `innings-${data.inningsId}` });
}

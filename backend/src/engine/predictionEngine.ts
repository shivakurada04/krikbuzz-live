import { FindOptions, Transaction } from 'sequelize';
import {
  Over,
  Prediction,
  PredictionBucket,
  Leaderboard,
  OutboxEvent,
} from '../models';
import { sequelize } from '../config/database';

export function getBucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function calculatePredictionPoints(
  predicted: PredictionBucket,
  actualRuns: number,
): { points: number; isCorrect: boolean; actualBucket: PredictionBucket } {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predicted === actualBucket) {
    return { points: 10, isCorrect: true, actualBucket };
  }

  const order: PredictionBucket[] = ['0-5', '6-10', '11+'];
  const distance = Math.abs(order.indexOf(predicted) - order.indexOf(actualBucket));
  if (distance === 1) {
    return { points: 3, isCorrect: false, actualBucket };
  }

  return { points: 0, isCorrect: false, actualBucket };
}

export function getLockOption(transaction: Transaction): {
  transaction: Transaction;
  lock?: FindOptions['lock'];
} {
  const dialect = sequelize.getDialect();
  if (dialect === 'postgres') {
    return { transaction, lock: transaction.LOCK.UPDATE };
  }
  return { transaction };
}

export async function scoreCompletedOver(
  inningsId: number,
  matchId: string,
  overNumber: number,
  actualRuns: number,
  transaction: Transaction,
): Promise<boolean> {
  const lockOpts = getLockOption(transaction);
  const over = await Over.findOne({
    where: { innings_id: inningsId, over_number: overNumber },
    ...lockOpts,
  });

  if (!over) return false;
  if (over.status === 'SCORED' || over.status === 'VOID') {
    // Idempotent guard: never score the same over twice
    return false;
  }

  await over.update({ status: 'SCORED' }, { transaction });

  const pendingPredictions = await Prediction.findAll({
    where: {
      innings_id: inningsId,
      over_number: overNumber,
      status: 'PENDING',
    },
    ...lockOpts,
  });

  if (pendingPredictions.length === 0) {
    return true;
  }

  for (const pred of pendingPredictions) {
    const { points, isCorrect } = calculatePredictionPoints(pred.bucket, actualRuns);
    await pred.update(
      {
        points,
        status: 'SCORED',
      },
      { transaction },
    );

    const [entry] = await Leaderboard.findOrCreate({
      where: { match_id: matchId, user_id: pred.user_id },
      defaults: {
        match_id: matchId,
        user_id: pred.user_id,
        total_points: 0,
        correct_predictions: 0,
        total_predictions: 0,
        current_streak: 0,
        best_streak: 0,
        achievements: '[]',
      },
      transaction,
    });

    const nextTotalPoints = entry.total_points + points;
    const nextCorrect = entry.correct_predictions + (isCorrect ? 1 : 0);
    const nextTotalPreds = entry.total_predictions + 1;
    const nextStreak = isCorrect ? entry.current_streak + 1 : 0;
    const nextBestStreak = Math.max(entry.best_streak, nextStreak);

    const badges = new Set<string>(JSON.parse(entry.achievements || '[]') as string[]);
    if (nextCorrect >= 1) badges.add('First Hit');
    if (nextBestStreak >= 3) badges.add('Hat-Trick Streak');
    if (nextBestStreak >= 5) badges.add('On Fire 5x');
    if (nextTotalPoints >= 50) badges.add('Half-Century');
    if (nextTotalPoints >= 100) badges.add('Century Club');

    await entry.update(
      {
        total_points: nextTotalPoints,
        correct_predictions: nextCorrect,
        total_predictions: nextTotalPreds,
        current_streak: nextStreak,
        best_streak: nextBestStreak,
        achievements: JSON.stringify(Array.from(badges)),
      },
      { transaction },
    );
  }

  await OutboxEvent.create(
    {
      event_type: 'leaderboard_update',
      match_id: matchId,
      seq: null,
      payload: JSON.stringify({
        type: 'leaderboard_update',
        matchId,
        inningsId,
        overNumber,
        actualRuns,
      }),
    },
    { transaction },
  );

  return true;
}

export async function voidPartialOver(
  inningsId: number,
  overNumber: number,
  transaction: Transaction,
): Promise<void> {
  const lockOpts = getLockOption(transaction);
  const over = await Over.findOne({
    where: { innings_id: inningsId, over_number: overNumber },
    ...lockOpts,
  });

  if (over && (over.status === 'OPEN' || over.status === 'LOCKED')) {
    await over.update({ status: 'VOID' }, { transaction });
  }

  await Prediction.update(
    { status: 'VOID', points: 0 },
    {
      where: {
        innings_id: inningsId,
        over_number: overNumber,
        status: 'PENDING',
      },
      transaction,
    },
  );
}

import { Transaction } from 'sequelize';
import { sequelize } from '../config/database';
import {
  Match,
  MatchGame,
  Innings,
  Team,
  Player,
  Ball,
  BattingStat,
  BowlingStat,
  Over,
  Commentary,
  OutboxEvent,
  ExtraType,
  WicketType,
} from '../models';
import { formatOvers, calculateRunRate } from './scoreEngine';
import { getLockOption, scoreCompletedOver, voidPartialOver } from './predictionEngine';

export type DeliveryOutcomeKey =
  | 'DOT'
  | 'ONE'
  | 'TWO'
  | 'THREE'
  | 'FOUR'
  | 'SIX'
  | 'WICKET'
  | 'WIDE'
  | 'NO_BALL';

export interface DeliveryOutcome {
  key: DeliveryOutcomeKey;
  runs: number;
  extras: number;
  extraType: ExtraType;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: WicketType;
}

export interface BallEventPayload {
  type: 'ball';
  matchId: string;
  gameId: number;
  seq: number;
  innings: number;
  over: number;
  delivery: number;
  runs: number;
  extras: number;
  extraType: ExtraType;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: WicketType;
  isFreeHit: boolean;
  batsman: string;
  bowler: string;
  batterRuns?: number;
  milestone?: 'FIFTY' | 'CENTURY' | null;
  score: {
    runs: number;
    wickets: number;
    overs: string;
    runRate: number;
  };
}

export interface ProcessDeliveryResult {
  ballId: number;
  inningsId: number;
  event: BallEventPayload;
  fallbackCommentary: string;
  completedInningsId: number | null;
  wicketAlert: {
    matchId: string;
    batsman: string;
    bowler: string;
    score: string;
    overs: string;
  } | null;
}

const OUTCOME_WEIGHTS: Array<{ key: DeliveryOutcomeKey; weight: number }> = [
  { key: 'DOT', weight: 30 },
  { key: 'ONE', weight: 32 },
  { key: 'TWO', weight: 12 },
  { key: 'THREE', weight: 2 },
  { key: 'FOUR', weight: 12 },
  { key: 'SIX', weight: 5 },
  { key: 'WICKET', weight: 4 },
  { key: 'WIDE', weight: 2 },
  { key: 'NO_BALL', weight: 1 },
];

const WICKET_TYPES: WicketType[] = ['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED'];

export function generateWeightedOutcome(rng: () => number = Math.random): DeliveryOutcomeKey {
  const totalWeight = OUTCOME_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);
  let r = rng() * totalWeight;
  for (const item of OUTCOME_WEIGHTS) {
    r -= item.weight;
    if (r <= 0) return item.key;
  }
  return 'DOT';
}

export function resolveOutcome(
  key: DeliveryOutcomeKey,
  isFreeHit: boolean,
  rng: () => number = Math.random,
): DeliveryOutcome {
  switch (key) {
    case 'DOT':
      return { key, runs: 0, extras: 0, extraType: 'NONE', isLegal: true, isWicket: false, wicketType: 'NONE' };
    case 'ONE':
      return { key, runs: 1, extras: 0, extraType: 'NONE', isLegal: true, isWicket: false, wicketType: 'NONE' };
    case 'TWO':
      return { key, runs: 2, extras: 0, extraType: 'NONE', isLegal: true, isWicket: false, wicketType: 'NONE' };
    case 'THREE':
      return { key, runs: 3, extras: 0, extraType: 'NONE', isLegal: true, isWicket: false, wicketType: 'NONE' };
    case 'FOUR':
      return { key, runs: 4, extras: 0, extraType: 'NONE', isLegal: true, isWicket: false, wicketType: 'NONE' };
    case 'SIX':
      return { key, runs: 6, extras: 0, extraType: 'NONE', isLegal: true, isWicket: false, wicketType: 'NONE' };
    case 'WIDE':
      return { key, runs: 0, extras: 1, extraType: 'WIDE', isLegal: false, isWicket: false, wicketType: 'NONE' };
    case 'NO_BALL':
      return { key, runs: 0, extras: 1, extraType: 'NO_BALL', isLegal: false, isWicket: false, wicketType: 'NONE' };
    case 'WICKET': {
      const chosenType = WICKET_TYPES[Math.floor(rng() * WICKET_TYPES.length)];
      // No-ball / Free-hit dismissal restriction: only RUN_OUT is allowed on a free hit
      if (isFreeHit && chosenType !== 'RUN_OUT') {
        return {
          key: 'DOT',
          runs: 0,
          extras: 0,
          extraType: 'NONE',
          isLegal: true,
          isWicket: false,
          wicketType: 'NONE',
        };
      }
      return {
        key,
        runs: 0,
        extras: 0,
        extraType: 'NONE',
        isLegal: true,
        isWicket: true,
        wicketType: chosenType,
      };
    }
  }
}

export function buildDeterministicCommentary(params: {
  over: number;
  delivery: number;
  batsman: string;
  bowler: string;
  runs: number;
  extras: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: WicketType;
  scoreRuns: number;
  scoreWickets: number;
}): string {
  const { over, delivery, batsman, bowler, runs, extraType, isWicket, wicketType, scoreRuns, scoreWickets } = params;
  const ballLabel = `${over - 1}.${delivery}`;
  const scoreStr = `${scoreRuns}/${scoreWickets}`;

  if (isWicket) {
    return `${ballLabel} — WICKET! ${batsman} is out (${wicketType.toLowerCase().replace('_', ' ')}) off ${bowler}. Score ${scoreStr}.`;
  }
  if (extraType === 'WIDE') {
    return `${ballLabel} — Wide ball from ${bowler}, 1 extra added. Score ${scoreStr}.`;
  }
  if (extraType === 'NO_BALL') {
    return `${ballLabel} — No ball by ${bowler}! Free hit coming up. Score ${scoreStr}.`;
  }
  if (runs === 6) {
    return `${ballLabel} — SIX! ${batsman} launches ${bowler} for six runs. Score ${scoreStr}.`;
  }
  if (runs === 4) {
    return `${ballLabel} — FOUR! ${batsman} finds the boundary off ${bowler}. Score ${scoreStr}.`;
  }
  if (runs === 0) {
    return `${ballLabel} — Dot ball, ${bowler} keeps ${batsman} quiet. Score ${scoreStr}.`;
  }
  return `${ballLabel} — ${batsman} takes ${runs} run${runs > 1 ? 's' : ''} off ${bowler}. Score ${scoreStr}.`;
}

export async function processDelivery(
  matchId: string,
  forcedOutcome?: DeliveryOutcomeKey,
  externalTx?: Transaction,
): Promise<ProcessDeliveryResult> {
  const execute = async (tx: Transaction): Promise<ProcessDeliveryResult> => {
    const lockOpts = getLockOption(tx);
    const match = await Match.findByPk(matchId, lockOpts);
    if (!match) {
      throw new Error(`Match ${matchId} not found`);
    }

    if (!match.current_game_id) {
      throw new Error(`Match ${matchId} has no active game`);
    }

    const innings = await Innings.findOne({
      where: { game_id: match.current_game_id, status: 'LIVE' },
      order: [['innings_number', 'ASC']],
      ...lockOpts,
    });

    if (!innings) {
      throw new Error(`No live innings found for match ${matchId}`);
    }

    const battingPlayers = await Player.findAll({
      where: { team_id: innings.batting_team_id },
      order: [['batting_order', 'ASC']],
      transaction: tx,
    });

    const bowlingPlayers = await Player.findAll({
      where: { team_id: innings.bowling_team_id },
      order: [['batting_order', 'ASC']],
      transaction: tx,
    });

    const strikerId = innings.striker_id ?? battingPlayers[0].id;
    const nonStrikerId = innings.non_striker_id ?? battingPlayers[1].id;
    const bowlerId = innings.current_bowler_id ?? bowlingPlayers[bowlingPlayers.length - 1].id;

    const striker = battingPlayers.find((p) => p.id === strikerId) || battingPlayers[0];
    const bowler = bowlingPlayers.find((p) => p.id === bowlerId) || bowlingPlayers[bowlingPlayers.length - 1];

    const outcomeKey = forcedOutcome ?? generateWeightedOutcome();
    const isFreeHit = innings.free_hit_next;
    const outcome = resolveOutcome(outcomeKey, isFreeHit);

    const newSeq = match.last_seq + 1;
    const prevLegalBalls = innings.legal_balls;
    const newLegalBalls = outcome.isLegal ? prevLegalBalls + 1 : prevLegalBalls;

    const overNumber = outcome.isLegal
      ? Math.floor((newLegalBalls - 1) / 6) + 1
      : Math.floor(prevLegalBalls / 6) + 1;
    const deliveryNo = outcome.isLegal
      ? ((newLegalBalls - 1) % 6) + 1
      : (prevLegalBalls % 6) + 1;

    const totalBallRuns = outcome.runs + outcome.extras;
    const newInningsRuns = innings.runs + totalBallRuns;
    const newInningsExtras = innings.extras + outcome.extras;
    const newInningsWickets = innings.wickets + (outcome.isWicket ? 1 : 0);

    const oversStr = formatOvers(newLegalBalls);
    const runRate = calculateRunRate(newInningsRuns, newLegalBalls);

    // Ensure Over record exists and lock predictions immediately on first delivery (even wide/no-ball)
    const [overRecord] = await Over.findOrCreate({
      where: { innings_id: innings.id, over_number: overNumber },
      defaults: { innings_id: innings.id, over_number: overNumber, status: 'OPEN' },
      transaction: tx,
    });

    if (overRecord.status === 'OPEN') {
      await overRecord.update({ status: 'LOCKED' }, { transaction: tx });
    }

    await overRecord.update(
      {
        runs: overRecord.runs + totalBallRuns,
        wickets: overRecord.wickets + (outcome.isWicket ? 1 : 0),
        legal_balls: overRecord.legal_balls + (outcome.isLegal ? 1 : 0),
      },
      { transaction: tx },
    );

    // Create Ball record (UNIQUE (match_id, seq) enforced)
    const ball = await Ball.create(
      {
        match_id: match.id,
        game_id: match.current_game_id,
        innings_id: innings.id,
        seq: newSeq,
        over: overNumber,
        delivery_no: deliveryNo,
        batter_id: striker.id,
        non_striker_id: nonStrikerId,
        bowler_id: bowler.id,
        runs: outcome.runs,
        extras: outcome.extras,
        extra_type: outcome.extraType,
        is_legal: outcome.isLegal,
        is_wicket: outcome.isWicket,
        wicket_type: outcome.wicketType,
        dismissed_player_id: outcome.isWicket ? striker.id : null,
        is_free_hit: isFreeHit,
        score_runs: newInningsRuns,
        score_wickets: newInningsWickets,
        score_overs: oversStr,
        score_run_rate: runRate,
      },
      { transaction: tx },
    );

    // Update BattingStat
    const [batterStat] = await BattingStat.findOrCreate({
      where: { innings_id: innings.id, player_id: striker.id },
      defaults: { innings_id: innings.id, player_id: striker.id },
      transaction: tx,
    });

    const prevBatterRuns = batterStat.runs;
    const newBatterRuns = prevBatterRuns + outcome.runs;
    const milestone: 'FIFTY' | 'CENTURY' | null =
      prevBatterRuns < 100 && newBatterRuns >= 100
        ? 'CENTURY'
        : prevBatterRuns < 50 && newBatterRuns >= 50
          ? 'FIFTY'
          : null;

    await batterStat.update(
      {
        runs: newBatterRuns,
        balls: batterStat.balls + (outcome.extraType === 'WIDE' ? 0 : 1),
        fours: batterStat.fours + (outcome.runs === 4 ? 1 : 0),
        sixes: batterStat.sixes + (outcome.runs === 6 ? 1 : 0),
        is_out: outcome.isWicket ? true : batterStat.is_out,
        dismissal_text: outcome.isWicket
          ? `${outcome.wicketType.toLowerCase().replace('_', ' ')} b ${bowler.name}`
          : batterStat.dismissal_text,
      },
      { transaction: tx },
    );

    // Update BowlingStat
    const [bowlerStat] = await BowlingStat.findOrCreate({
      where: { innings_id: innings.id, player_id: bowler.id },
      defaults: { innings_id: innings.id, player_id: bowler.id },
      transaction: tx,
    });

    await bowlerStat.update(
      {
        legal_balls: bowlerStat.legal_balls + (outcome.isLegal ? 1 : 0),
        runs: bowlerStat.runs + totalBallRuns,
        wickets: bowlerStat.wickets + (outcome.isWicket && outcome.wicketType !== 'RUN_OUT' ? 1 : 0),
        wides: bowlerStat.wides + (outcome.extraType === 'WIDE' ? 1 : 0),
        no_balls: bowlerStat.no_balls + (outcome.extraType === 'NO_BALL' ? 1 : 0),
      },
      { transaction: tx },
    );

    // Determine next striker / non-striker / bowler
    let nextStrikerId = striker.id;
    let nextNonStrikerId = nonStrikerId;
    let nextBatterIndex = innings.next_batter_index;
    let nextBowlerId = bowler.id;

    if (outcome.isWicket && newInningsWickets < 10) {
      const incoming = battingPlayers[nextBatterIndex - 1];
      if (incoming) {
        nextStrikerId = incoming.id;
        nextBatterIndex += 1;
        await BattingStat.findOrCreate({
          where: { innings_id: innings.id, player_id: incoming.id },
          defaults: { innings_id: innings.id, player_id: incoming.id },
          transaction: tx,
        });
      }
    } else if (outcome.runs % 2 === 1) {
      // Odd completed runs rotate strike
      const temp = nextStrikerId;
      nextStrikerId = nextNonStrikerId;
      nextNonStrikerId = temp;
    }

    const isOverComplete = outcome.isLegal && newLegalBalls % 6 === 0;
    const isTargetChased =
      innings.innings_number === 2 &&
      innings.target_runs !== null &&
      newInningsRuns >= innings.target_runs;
    const isAllOut = newInningsWickets >= 10;
    const isOversExhausted = newLegalBalls >= 120;
    const isInningsComplete = isTargetChased || isAllOut || isOversExhausted;

    if (isOverComplete) {
      await scoreCompletedOver(innings.id, match.id, overNumber, overRecord.runs + totalBallRuns, tx);

      // Rotate strike at end of over
      const temp = nextStrikerId;
      nextStrikerId = nextNonStrikerId;
      nextNonStrikerId = temp;

      // Rotate bowler
      const eligibleBowlers = bowlingPlayers.filter(
        (p) => p.role === 'BOWLER' || p.role === 'ALL_ROUNDER',
      );
      const pool = eligibleBowlers.length > 1 ? eligibleBowlers : bowlingPlayers;
      const curIdx = pool.findIndex((p) => p.id === bowler.id);
      const nextBowler = pool[(curIdx + 1) % pool.length];
      nextBowlerId = nextBowler.id;

      if (!isInningsComplete) {
        await Over.findOrCreate({
          where: { innings_id: innings.id, over_number: overNumber + 1 },
          defaults: { innings_id: innings.id, over_number: overNumber + 1, status: 'OPEN' },
          transaction: tx,
        });
      }
    } else if (isInningsComplete && newLegalBalls % 6 !== 0) {
      // Documented policy: void partial over predictions if innings ends mid-over
      await voidPartialOver(innings.id, overNumber, tx);
    }

    const nextFreeHit =
      outcome.extraType === 'NO_BALL' ? true : outcome.isLegal ? false : isFreeHit;

    await innings.update(
      {
        runs: newInningsRuns,
        wickets: newInningsWickets,
        legal_balls: newLegalBalls,
        extras: newInningsExtras,
        striker_id: nextStrikerId,
        non_striker_id: nextNonStrikerId,
        current_bowler_id: nextBowlerId,
        next_batter_index: nextBatterIndex,
        free_hit_next: nextFreeHit,
        status: isInningsComplete ? 'COMPLETED' : 'LIVE',
      },
      { transaction: tx },
    );

    let nextGameId = match.current_game_id;
    let completedInningsId: number | null = isInningsComplete ? innings.id : null;

    if (isInningsComplete) {
      if (innings.innings_number === 1) {
        // Start Innings 2
        const secondBattingPlayers = await Player.findAll({
          where: { team_id: innings.bowling_team_id },
          order: [['batting_order', 'ASC']],
          transaction: tx,
        });
        const secondBowlingPlayers = await Player.findAll({
          where: { team_id: innings.batting_team_id },
          order: [['batting_order', 'ASC']],
          transaction: tx,
        });
        const secondBowler =
          secondBowlingPlayers.find((p) => p.role === 'BOWLER') ||
          secondBowlingPlayers[secondBowlingPlayers.length - 1];

        const innings2 = await Innings.create(
          {
            game_id: match.current_game_id,
            innings_number: 2,
            batting_team_id: innings.bowling_team_id,
            bowling_team_id: innings.batting_team_id,
            target_runs: newInningsRuns + 1,
            striker_id: secondBattingPlayers[0].id,
            non_striker_id: secondBattingPlayers[1].id,
            current_bowler_id: secondBowler.id,
            next_batter_index: 3,
            status: 'LIVE',
          },
          { transaction: tx },
        );

        await BattingStat.bulkCreate(
          [
            { innings_id: innings2.id, player_id: secondBattingPlayers[0].id },
            { innings_id: innings2.id, player_id: secondBattingPlayers[1].id },
          ],
          { transaction: tx },
        );
        await BowlingStat.create(
          { innings_id: innings2.id, player_id: secondBowler.id },
          { transaction: tx },
        );
        await Over.create(
          { innings_id: innings2.id, over_number: 1, status: 'OPEN' },
          { transaction: tx },
        );
      } else {
        // Innings 2 complete: determine winner, margin, or tie, then start next MatchGame under demo
        const currentGame = await MatchGame.findByPk(match.current_game_id, { transaction: tx });
        const innings1 = await Innings.findOne({
          where: { game_id: match.current_game_id, innings_number: 1 },
          transaction: tx,
        });
        const battingTeam = await Team.findByPk(innings.batting_team_id, { transaction: tx });
        const bowlingTeam = await Team.findByPk(innings.bowling_team_id, { transaction: tx });

        let winnerTeamId: number | null = null;
        let resultText = 'Match Tied';

        if (innings1) {
          if (newInningsRuns > innings1.runs) {
            winnerTeamId = innings.batting_team_id;
            const wicketsLeft = 10 - newInningsWickets;
            resultText = `${battingTeam?.name || 'Chasing team'} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
          } else if (newInningsRuns < innings1.runs) {
            winnerTeamId = innings.bowling_team_id;
            const margin = innings1.runs - newInningsRuns;
            resultText = `${bowlingTeam?.name || 'Defending team'} won by ${margin} run${margin === 1 ? '' : 's'}`;
          }
        }

        if (currentGame) {
          await currentGame.update(
            {
              winner_team_id: winnerTeamId,
              result_text: resultText,
              status: 'COMPLETED',
            },
            { transaction: tx },
          );
        }

        // Always-live demo loop: create next game_id, preserve global seq!
        const nextCycle = (currentGame?.cycle_number ?? 1) + 1;
        const newGame = await MatchGame.create(
          {
            match_id: match.id,
            cycle_number: nextCycle,
            status: 'LIVE',
          },
          { transaction: tx },
        );
        nextGameId = newGame.id;

        const teamAPlayers = await Player.findAll({
          where: { team_id: match.team_a_id },
          order: [['batting_order', 'ASC']],
          transaction: tx,
        });
        const teamBPlayers = await Player.findAll({
          where: { team_id: match.team_b_id },
          order: [['batting_order', 'ASC']],
          transaction: tx,
        });
        const openerBowler =
          teamBPlayers.find((p) => p.role === 'BOWLER') || teamBPlayers[teamBPlayers.length - 1];

        const nextInnings1 = await Innings.create(
          {
            game_id: newGame.id,
            innings_number: 1,
            batting_team_id: match.team_a_id,
            bowling_team_id: match.team_b_id,
            striker_id: teamAPlayers[0].id,
            non_striker_id: teamAPlayers[1].id,
            current_bowler_id: openerBowler.id,
            next_batter_index: 3,
            status: 'LIVE',
          },
          { transaction: tx },
        );

        await BattingStat.bulkCreate(
          [
            { innings_id: nextInnings1.id, player_id: teamAPlayers[0].id },
            { innings_id: nextInnings1.id, player_id: teamAPlayers[1].id },
          ],
          { transaction: tx },
        );
        await BowlingStat.create(
          { innings_id: nextInnings1.id, player_id: openerBowler.id },
          { transaction: tx },
        );
        await Over.create(
          { innings_id: nextInnings1.id, over_number: 1, status: 'OPEN' },
          { transaction: tx },
        );
      }
    }

    await match.update(
      {
        last_seq: newSeq,
        current_game_id: nextGameId,
      },
      { transaction: tx },
    );

    const fallbackCommentary = buildDeterministicCommentary({
      over: overNumber,
      delivery: deliveryNo,
      batsman: striker.name,
      bowler: bowler.name,
      runs: outcome.runs,
      extras: outcome.extras,
      extraType: outcome.extraType,
      isWicket: outcome.isWicket,
      wicketType: outcome.wicketType,
      scoreRuns: newInningsRuns,
      scoreWickets: newInningsWickets,
    });

    await Commentary.create(
      {
        ball_id: ball.id,
        match_id: match.id,
        seq: newSeq,
        text: fallbackCommentary,
        generation_status: 'FALLBACK',
      },
      { transaction: tx },
    );

    const eventPayload: BallEventPayload = {
      type: 'ball',
      matchId: match.id,
      gameId: innings.game_id,
      seq: newSeq,
      innings: innings.innings_number,
      over: overNumber,
      delivery: deliveryNo,
      runs: outcome.runs,
      extras: outcome.extras,
      extraType: outcome.extraType,
      isLegal: outcome.isLegal,
      isWicket: outcome.isWicket,
      wicketType: outcome.wicketType,
      isFreeHit,
      batsman: striker.name,
      bowler: bowler.name,
      batterRuns: newBatterRuns,
      milestone,
      score: {
        runs: newInningsRuns,
        wickets: newInningsWickets,
        overs: oversStr,
        runRate,
      },
    };

    await OutboxEvent.create(
      {
        event_type: 'ball',
        match_id: match.id,
        seq: newSeq,
        payload: JSON.stringify(eventPayload),
      },
      { transaction: tx },
    );

    return {
      ballId: ball.id,
      inningsId: innings.id,
      event: eventPayload,
      fallbackCommentary,
      completedInningsId,
      wicketAlert: outcome.isWicket
        ? {
            matchId: match.id,
            batsman: striker.name,
            bowler: bowler.name,
            score: `${newInningsRuns}/${newInningsWickets}`,
            overs: oversStr,
          }
        : null,
    };
  };

  if (externalTx) {
    return execute(externalTx);
  }
  return sequelize.transaction(execute);
}

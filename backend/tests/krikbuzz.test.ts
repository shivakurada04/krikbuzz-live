process.env.NODE_ENV = 'test';
process.env.USE_SQLITE_TEST = 'true';
process.env.DISABLE_REDIS_TEST = 'true';

import http from 'http';
import request from 'supertest';
import WebSocket from 'ws';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app';
import { attachWebSocketHub } from '../src/websocket/wsHub';
import { sequelize, Over, Leaderboard, Match, Innings } from '../src/models';
import { seedDatabase } from '../src/seeders/run';
import { env } from '../src/config/env';
import { calculateRunRate, formatOvers } from '../src/engine/scoreEngine';
import { calculatePredictionPoints, scoreCompletedOver } from '../src/engine/predictionEngine';

let server: http.Server;
let baseUrl: string;
let wsBaseUrl: string;
let adminToken: string;
let fanToken: string;
let fan2Token: string;

beforeAll(async () => {
  await sequelize.sync({ force: true });
  await seedDatabase();

  const app = createApp();
  server = http.createServer(app);
  attachWebSocketHub(server);

  await new Promise<void>((resolve) => {
    server.listen(0, () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const adminLogin = await request(baseUrl).post('/api/auth/login').send({
    email: env.adminEmail,
    password: env.adminPassword,
  });
  adminToken = adminLogin.body.token;
});

afterAll(async () => {
  server?.close();
  await sequelize.close();
});

describe('Krikbuzz Live — Core Engine, Auth, WS, Predictions, Chat & AI', () => {
  it('verifies scoreEngine run rate and overs math (16.4 overs = 100 legal balls)', () => {
    expect(formatOvers(100)).toBe('16.4');
    expect(calculateRunRate(142, 100)).toBe(8.52);
  });

  it('verifies prediction scoring rules (+10 exact, +3 adjacent, 0 far)', () => {
    expect(calculatePredictionPoints('6-10', 8)).toEqual({
      points: 10,
      isCorrect: true,
      actualBucket: '6-10',
    });
    expect(calculatePredictionPoints('6-10', 12)).toEqual({
      points: 3,
      isCorrect: false,
      actualBucket: '11+',
    });
    expect(calculatePredictionPoints('0-5', 12)).toEqual({
      points: 0,
      isCorrect: false,
      actualBucket: '11+',
    });
  });

  it('prevents admin role escalation on signup and rejects duplicate emails', async () => {
    const signupRes = await request(baseUrl).post('/api/auth/signup').send({
      name: 'Fan One',
      email: 'fan1@example.com',
      password: 'Password123!',
      role: 'admin',
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.user.role).toBe('fan');
    fanToken = signupRes.body.token;

    const dupRes = await request(baseUrl).post('/api/auth/signup').send({
      name: 'Fan One Dup',
      email: 'fan1@example.com',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);

    const signup2 = await request(baseUrl).post('/api/auth/signup').send({
      name: 'Fan Two',
      email: 'fan2@example.com',
      password: 'Password123!',
    });
    fan2Token = signup2.body.token;
  });

  it('blocks fan from calling simulate API (HTTP 403)', async () => {
    const res = await request(baseUrl)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ outcome: 'FOUR' });
    expect(res.status).toBe(403);
  });

  it('locks over immediately on a wide and does not increment legal over count', async () => {
    // Submit prediction for Over 2 using { innings, over, bucket } contract shape
    const predRes = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 2, bucket: '6-10' });
    expect(predRes.status).toBe(201);

    // Duplicate prediction rejected
    const dupPred = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ overNumber: 2, bucket: '0-5' });
    expect(dupPred.status).toBe(409);

    // Simulate 5 legal balls + 1 wide = 6 deliveries, but only 5 legal balls (0.5 overs)
    for (let i = 0; i < 5; i++) {
      await request(baseUrl)
        .post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ outcome: 'ONE' });
    }
    const wideRes = await request(baseUrl)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ outcome: 'WIDE' });

    expect(wideRes.status).toBe(201);
    expect(wideRes.body.event.score.overs).toBe('0.5');

    // Trying to predict Over 1 now (already LOCKED) is rejected
    const latePred = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ overNumber: 1, bucket: '0-5' });
    expect(latePred.status).toBe(409);

    // 6th legal ball completes Over 1 -> 1.0 overs
    const sixthLegal = await request(baseUrl)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ outcome: 'FOUR' });
    expect(sixthLegal.body.event.score.overs).toBe('1.0');
  });

  it('scores Over 2 predictions once and prevents duplicate points on repeated scoring', async () => {
    // Bowl 6 legal balls (2 runs each = 12 runs -> '11+' bucket, adjacent to '6-10' => +3 pts)
    for (let i = 0; i < 6; i++) {
      await request(baseUrl)
        .post('/api/matches/demo/simulate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ outcome: 'TWO' });
    }

    const lbRes = await request(baseUrl).get('/api/matches/demo/leaderboard');
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard[0].totalPoints).toBe(3);

    // Repeated scoring job must be idempotent
    const innings = await Innings.findOne({ where: { status: 'LIVE' } });
    await sequelize.transaction(async (tx) => {
      const scoredAgain = await scoreCompletedOver(innings!.id, 'demo', 2, 12, tx);
      expect(scoredAgain).toBe(false);
    });

    const lbAfter = await Leaderboard.findOne({ where: { match_id: 'demo' } });
    expect(lbAfter?.total_points).toBe(3);
  });

  it('enforces fan chat moderation (422) and sliding-window rate limit (429)', async () => {
    const abusive = await request(baseUrl)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'You are such an idiot' });
    expect(abusive.status).toBe(422);

    const hinglishAbuse = await request(baseUrl)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'chutiya bowling' });
    expect(hinglishAbuse.status).toBe(422);

    for (let i = 1; i <= 5; i++) {
      const ok = await request(baseUrl)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fan2Token}`)
        .send({ text: `Great shot number ${i}!` });
      expect(ok.status).toBe(201);
    }

    const sixth = await request(baseUrl)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ text: 'Sixth message should be rate limited' });
    expect(sixth.status).toBe(429);
  });

  it('answers grounded match questions with seq and refuses unknown queries', async () => {
    const topRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'Who is the top scorer?' });
    expect(topRes.status).toBe(200);
    expect(topRes.body.grounded).toBe(true);
    expect(topRes.body.seq).toBeGreaterThan(0);

    const wideAsk = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'how many wide ball bowled today' });
    expect(wideAsk.status).toBe(200);
    expect(wideAsk.body.sources).toContain('getExtrasAndBoundaries');
    expect(wideAsk.body.answer.toLowerCase()).toContain('wide');

    const weatherRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'What is the weather in Melbourne?' });
    expect(weatherRes.status).toBe(200);
    expect(weatherRes.body.answer.toLowerCase()).toContain('unavailable');
  });

  it('replays missed balls in order on WebSocket reconnect without duplicates', async () => {
    const matchBefore = await Match.findByPk('demo');
    const sinceSeq = Math.max(0, (matchBefore?.last_seq ?? 5) - 5);

    const receivedSeqs: number[] = [];
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=${sinceSeq}`);
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          receivedSeqs.push(msg.seq);
          if (receivedSeqs.length >= 5) {
            ws.close();
            resolve();
          }
        }
      });
      ws.on('error', reject);
      setTimeout(() => {
        ws.close();
        resolve();
      }, 2000);
    });

    expect(receivedSeqs.length).toBe(5);
    const unique = new Set(receivedSeqs);
    expect(unique.size).toBe(5);
    expect(receivedSeqs).toEqual([...receivedSeqs].sort((a, b) => a - b));
  });

  it('serves win probability, charts data, multilingual commentary, reactions, and admin metrics', async () => {
    const matchRes = await request(baseUrl).get('/api/matches/demo');
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.innings[0].winProbability.isEstimate).toBe(true);

    const chartsRes = await request(baseUrl).get('/api/matches/demo/charts');
    expect(chartsRes.status).toBe(200);
    expect(chartsRes.body.series.length).toBeGreaterThan(0);

    const hiComm = await request(baseUrl).get('/api/matches/demo/commentary?lang=hi');
    expect(hiComm.status).toBe(200);
    expect(hiComm.body.lang).toBe('hi');

    const reactRes = await request(baseUrl)
      .post('/api/matches/demo/reactions')
      .send({ emoji: '🔥' });
    expect(reactRes.status).toBe(201);

    const metricsRes = await request(baseUrl)
      .get('/api/matches/demo/admin/metrics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(metricsRes.status).toBe(200);
    expect(typeof metricsRes.body.blockedChatCount).toBe('number');
  });
});

import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { Op } from 'sequelize';
import { Ball, Player, Innings } from '../models';
import { localEventBus } from '../events/bus';
import { logger } from '../utils/logger';
import { runtimeMetrics } from '../utils/metrics';

interface ClientState {
  ws: WebSocket;
  matchId: string;
  isAlive: boolean;
  isReplaying: boolean;
  lastSentSeq: number;
  buffer: Array<Record<string, unknown>>;
}

const MAX_BUFFERED_BYTES = 1024 * 1024; // 1MB backpressure threshold

function sendSafe(client: ClientState, data: Record<string, unknown>): void {
  if (client.ws.readyState !== WebSocket.OPEN) return;
  if (client.ws.bufferedAmount > MAX_BUFFERED_BYTES) {
    logger.warn('Closing slow WebSocket client due to backpressure', {
      matchId: client.matchId,
      bufferedAmount: client.ws.bufferedAmount,
    });
    client.ws.close(1008, 'Slow client backpressure');
    return;
  }

  const seq = typeof data.seq === 'number' ? data.seq : null;
  if (data.type === 'ball' && seq !== null) {
    if (seq <= client.lastSentSeq) {
      return; // Deduplicate
    }
    client.lastSentSeq = seq;
  }

  client.ws.send(JSON.stringify(data));
}

export function attachWebSocketHub(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clients = new Set<ClientState>();

  const heartbeatInterval = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        clients.delete(client);
        client.ws.terminate();
        continue;
      }
      client.isAlive = false;
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.ping();
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = url.searchParams.get('matchId') || 'demo';
    const sinceParam = parseInt(url.searchParams.get('since') || '0', 10);
    const since = Number.isNaN(sinceParam) || sinceParam < 0 ? 0 : sinceParam;

    const client: ClientState = {
      ws,
      matchId,
      isAlive: true,
      isReplaying: true,
      lastSentSeq: since,
      buffer: [],
    };
    clients.add(client);
    runtimeMetrics.connectedWsClients = clients.size;

    ws.on('pong', () => {
      client.isAlive = true;
    });

    // 1. Subscribe and buffer BEFORE reading replay history from PostgreSQL
    const onBall = (payload: Record<string, unknown>) => {
      if (client.isReplaying) {
        client.buffer.push(payload);
      } else {
        sendSafe(client, payload);
      }
    };

    const onOtherEvent = (payload: Record<string, unknown>) => {
      if (client.isReplaying) {
        client.buffer.push(payload);
      } else {
        sendSafe(client, payload);
      }
    };

    const ballChannel = `match:${matchId}:balls`;
    const chatChannel = `match:${matchId}:chat`;
    const eventChannel = `match:${matchId}:events`;

    localEventBus.on(ballChannel, onBall);
    localEventBus.on(chatChannel, onOtherEvent);
    localEventBus.on(eventChannel, onOtherEvent);

    ws.on('close', () => {
      clients.delete(client);
      runtimeMetrics.connectedWsClients = clients.size;
      localEventBus.off(ballChannel, onBall);
      localEventBus.off(chatChannel, onOtherEvent);
      localEventBus.off(eventChannel, onOtherEvent);
    });

    try {
      // 2. Fetch missed balls from PostgreSQL in order
      const missedBalls = await Ball.findAll({
        where: {
          match_id: matchId,
          seq: { [Op.gt]: since },
        },
        include: [
          { model: Player, as: 'batter', attributes: ['name'] },
          { model: Player, as: 'bowler', attributes: ['name'] },
          { model: Innings, as: 'innings', attributes: ['innings_number'] },
        ],
        order: [['seq', 'ASC']],
        limit: 500,
      });

      for (const b of missedBalls) {
        const bJson = b as unknown as {
          batter?: { name: string };
          bowler?: { name: string };
          innings?: { innings_number: number };
        };
        sendSafe(client, {
          type: 'ball',
          matchId: b.match_id,
          gameId: b.game_id,
          seq: b.seq,
          innings: bJson.innings?.innings_number ?? 1,
          over: b.over,
          delivery: b.delivery_no,
          runs: b.runs,
          extras: b.extras,
          extraType: b.extra_type,
          isLegal: b.is_legal,
          isWicket: b.is_wicket,
          wicketType: b.wicket_type,
          isFreeHit: b.is_free_hit,
          batsman: bJson.batter?.name || 'Batter',
          bowler: bJson.bowler?.name || 'Bowler',
          score: {
            runs: b.score_runs,
            wickets: b.score_wickets,
            overs: b.score_overs,
            runRate: b.score_run_rate,
          },
        });
      }

      // 3. Flush buffered events without duplicates
      client.buffer.sort((a, b) => {
        const sa = typeof a.seq === 'number' ? a.seq : 0;
        const sb = typeof b.seq === 'number' ? b.seq : 0;
        return sa - sb;
      });

      for (const bufferedEvent of client.buffer) {
        sendSafe(client, bufferedEvent);
      }
      client.buffer = [];
      client.isReplaying = false;
    } catch (err) {
      logger.error('WebSocket replay failed', { matchId, error: (err as Error).message });
      client.isReplaying = false;
    }
  });

  return wss;
}

import ws from 'k6/ws';
import { check } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const receivedBalls = new Counter('ws_received_balls');
const duplicateBalls = new Counter('ws_duplicate_balls');
const connectLatency = new Trend('ws_connect_latency_ms');

export const options = {
  stages: [
    { duration: '10s', target: 50 },
    { duration: '20s', target: 100 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    ws_duplicate_balls: ['count==0'],
  },
};

const WS_URL = __ENV.WS_URL || 'ws://localhost:4000/ws?matchId=demo&since=0';

export default function () {
  const start = Date.now();
  const seenSeqs = new Set();

  const res = ws.connect(WS_URL, {}, function (socket) {
    socket.on('open', () => {
      connectLatency.add(Date.now() - start);
    });

    socket.on('message', (data) => {
      try {
        const msg = JSON.parse(data);
        if (msg.type === 'ball' && typeof msg.seq === 'number') {
          if (seenSeqs.has(msg.seq)) {
            duplicateBalls.add(1);
          } else {
            seenSeqs.add(msg.seq);
            receivedBalls.add(1);
          }
        }
      } catch {
        // ignore non-json
      }
    });

    socket.setTimeout(() => {
      socket.close();
    }, 10000);
  });

  check(res, { 'WebSocket connected (101)': (r) => r && r.status === 101 });
}

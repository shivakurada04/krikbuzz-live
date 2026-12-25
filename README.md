# Krikbuzz Live

Real-time cricket match centre, live over predictions, moderated fan chat, and grounded AI commentary/Q&A.

## Architecture

```mermaid
flowchart LR
    Client["Next.js Frontend + PWA (Native WS)"] --> Nginx["Nginx (HTTP + WSS)"]
    Nginx --> API1["Express API Instance 1"]
    Nginx --> API2["Express API Instance 2"]
    Sim["Standalone Cricket Simulator (Redis Lock)"] --> PG[(PostgreSQL)]
    Sim --> Redis[(Redis Pub/Sub & Cache)]
    Sim --> BullMQ["BullMQ Commentary & Summary Worker"]
    BullMQ --> AI["Gemini / Groq LLM + Deterministic Fallback"]
    API1 <--> Redis
    API2 <--> Redis
    API1 <--> PG
    API2 <--> PG
```

## Database ER Overview

- `users` (`id`, `name`, `email`, `password_hash`, `role`)
- `teams` (`id`, `name`, `short_name`, `logo`)
- `players` (`id`, `team_id`, `name`, `role`, `batting_order`)
- `matches` (`id`, `team_a_id`, `team_b_id`, `status`, `current_game_id`, `last_seq`)
- `match_games` (`id`, `match_id`, `cycle_number`, `winner_team_id`, `result_text`)
- `innings` (`id`, `game_id`, `innings_number`, `batting_team_id`, `bowling_team_id`, `runs`, `wickets`, `legal_balls`)
- `balls` (`id`, `match_id`, `game_id`, `innings_id`, `seq`, `over`, `delivery_no`, `runs`, `extras`, `is_legal`, `is_wicket`) — `UNIQUE(match_id, seq)`
- `batting_stats`, `bowling_stats`, `overs` (`UNIQUE(innings_id, over_number)`), `predictions` (`UNIQUE(user_id, innings_id, over_number)`), `leaderboard` (`UNIQUE(match_id, user_id)`), `chat_messages`, `commentaries` (`UNIQUE(ball_id)`), `outbox_events`, `notifications`, `push_subscriptions`.

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env` and configure secrets (`JWT_SECRET`, `ADMIN_PASSWORD`, optional `GEMINI_API_KEY` or `GROQ_API_KEY`).
2. Start the full stack (Nginx, 2x API instances, Simulator, BullMQ Worker, Next.js Frontend, PostgreSQL, Redis):
   ```bash
   docker compose up --build -d
   ```
3. Access:
   - Frontend: `http://localhost`
   - API Health: `http://localhost/api/health`
   - Swagger Docs: `http://localhost/api/docs`
   - WebSocket: `ws://localhost/ws?matchId=demo&since=0`

## Local Development

### Backend
```bash
cd backend
npm install
npm run db:migrate
npm run db:seed
npm run dev        # API + WS hub on :4000
npm run dev:sim    # Standalone simulator
npm run dev:worker # BullMQ AI commentary & summary worker
```

### Frontend
```bash
cd frontend
npm install
npm run dev        # Next.js on :3000
```

## Testing & Load Testing

```bash
cd backend
npm test
```

WebSocket load test (50–100+ concurrent clients) with `k6`:
```bash
k6 run load-tests/ws-load.js
```

## Documented Assumptions & Policies

1. **Partial-Over Predictions**: If an innings concludes mid-over (all out or target chased before 6 legal deliveries), any `OPEN` or `LOCKED` predictions for that incomplete over are marked `VOID` with `0` points.
2. **Always-Live Demo Sequence**: When a 2-innings T20 game finishes under `matchId = "demo"`, a new `match_games` record (`cycle_number + 1`) is created while `matches.last_seq` continues monotonically so reconnecting WebSocket clients never miss or collide on sequence numbers.
3. **AI Fallback**: Ball broadcasting never waits for LLM calls. Deterministic commentary is stored and returned immediately, and BullMQ asynchronously upgrades commentary when an LLM provider is configured.

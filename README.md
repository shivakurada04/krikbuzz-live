# Krikbuzz Live

Real-time cricket match centre, live over predictions, moderated fan chat, and grounded AI commentary/Q&A.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the system diagram, data model, and engineering trade-offs.

---

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env` and configure secrets (`JWT_SECRET`, `ADMIN_PASSWORD`, optional `GEMINI_API_KEY` or `GROQ_API_KEY`, optional `VAPID_*` keys).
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

## Environment Variables (`.env.example`)
- **Database & Cache**: `DATABASE_URL`, `REDIS_URL`
- **Auth**: `JWT_SECRET`, `JWT_EXPIRES_IN`
- **Admin Seeder**: `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- **AI**: `AI_PROVIDER` (`gemini` | `groq` | `fallback`), `GEMINI_API_KEY`, `GROQ_API_KEY`, `AI_MODEL`
- **Simulator**: `SIMULATOR_INTERVAL_MS` (`2800`), `SIMULATOR_AUTO_START` (`true`)
- **Web Push (Optional)**: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`

## Test Logins & Access
- **Admin account** (provisioned via database seeder only — never via public signup):
  - Email: `admin@krikbuzz.live` (configurable via `ADMIN_EMAIL` in `.env`)
  - Password: `ChangeMeAdmin123!` (configurable via `ADMIN_PASSWORD` in `.env`)
- **Fan account**:
  - Register any new account at `/login` (`POST /api/auth/signup`), which always assigns role `fan`.

## Testing & Load Testing
```bash
cd backend
npm test
```
WebSocket load test with `k6`:
```bash
k6 run load-tests/ws-load.js
```

## Feature Status
- [x] **M1 Auth & RBAC**: JWT + bcrypt, server-side `fan` / `admin` role enforcement, signup escalation prevention.
- [x] **M2 Live Cricket Engine**: Always-live `demo` match, legal-ball overs, CRR, free-hit/no-ball/wide/wicket rules, monotonic `seq`.
- [x] **M3 Real-Time WebSockets**: Native `/ws?matchId=demo&since=0`, buffer-before-replay deduplication, ping/pong, client gap recovery.
- [x] **M4 Predictions & Leaderboard**: Row-locked over predictions (`0-5`, `6-10`, `11+`), `+10`/`+3`/`0` scoring, streaks & achievements.
- [x] **M5 Fan Chat**: Redis sliding-window rate limit (5 msgs / 10s -> `429`), multilingual & AI moderation (`422`), Hotstar-style floating reactions.
- [x] **M6 AI Integration**: Async BullMQ commentary worker (with deterministic fallback), tool-based grounded **Ask the Match** Q&A.
- [x] **M7 UX & Portal**: Mobile-first & desktop editorial layouts, Dark/Light theme, Worm & Manhattan charts, Win Probability estimate, Rankings & Team Hubs.
- [x] **G1 & G2**: 2x API instances with Redis Pub/Sub, AI 3-highlight innings summaries.
- [x] **Bonus**: Web Push wicket notifications (VAPID), PWA Service Worker + IndexedDB offline scorecard, Voice Ask the Match & Audio commentary.

## AI Usage Log
- **Development Assistance**: Used AI coding assistant for scaffolding boilerplate, Sequelize models, TypeScript refactoring, and test authoring; all cricket rules, database constraints, WebSocket replay logic, and API contracts were verified via `tsc` and Vitest (`10/10` passing).
- **Runtime AI**:
  - **Commentary**: Gemini / Groq generates 1-line ball commentary asynchronously via BullMQ (deterministic fallback if unavailable).
  - **Ask the Match**: Tool-based intent routing over read-only PostgreSQL queries (`getTopScorer`, `getBestBowler`, `getExtrasAndBoundaries`, etc.) with LLM phrasing and strict refusal on out-of-scope queries.
  - **Chat Moderation**: Structured JSON moderation (`{ allowed, category, reason }`) with multilingual pattern pre-filtering.

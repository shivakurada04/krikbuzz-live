# Krikbuzz Live — Architecture & Design

## System Architecture

Krikbuzz Live is built as a **modular monolith** with separate **simulator** and **background worker** processes behind Nginx, designed for sub-second WebSocket fan-out and horizontal scalability.

```mermaid
flowchart LR
    Client["Next.js Web + PWA Client\n(Native WS + IndexedDB)"] --> Nginx["Nginx Reverse Proxy\n(HTTP + WS Upgrade)"]
    Nginx --> API1["Express API + WS Hub 1"]
    Nginx --> API2["Express API + WS Hub 2"]
    Sim["Standalone Cricket Simulator\n(Redis Singleton Lock)"] --> PG[(PostgreSQL 16\nSingle Source of Truth)]
    Sim --> Redis[(Redis 7\nPub/Sub, Cache, Rate Limit, Lock)]
    Sim --> BullMQ["BullMQ Worker\n(AI Commentary & Summaries)"]
    BullMQ --> LLM["Gemini / Groq LLM\n(+ Deterministic Fallback)"]
    API1 <--> Redis
    API2 <--> Redis
    API1 <--> PG
    API2 <--> PG
```

### Process Responsibilities
1. **API + Native WebSocket Hub (`api-1`, `api-2`)**:
   - Serves REST endpoints (`/api/*`) with JWT authentication, Zod validation, Helmet, CORS, and Swagger (`/api/docs`).
   - Serves native WebSockets at `/ws?matchId=<id>&since=<seq>`.
   - Uses **buffer-before-replay deduplication**: subscribes to Redis Pub/Sub (`match:*:*`) and buffers live frames *before* reading missed balls (`seq > since`) from PostgreSQL, then flushes buffered frames in order without duplicates.
2. **Standalone Cricket Simulator (`simulator`)**:
   - Acquires a distributed Redis lock (`lock:simulator:demo`) so only one process generates balls (~every 2.8s), preventing duplicate deliveries across scaled API instances.
   - Executes every delivery inside an atomic PostgreSQL transaction (`LOCK.UPDATE` on `matches` and `overs`), writes `balls`, updates `batting_stats`, `bowling_stats`, `overs`, `innings`, and `outbox_events`, then publishes to Redis Pub/Sub.
   - Loops `matchId = "demo"` continuously across `match_games` (`cycle_number + 1`) while keeping `matches.last_seq` monotonically increasing.
3. **BullMQ Background Worker (`worker`)**:
   - Processes `commentary-generation` and `innings-summary` queues asynchronously so LLM latency never blocks live ball delivery.
   - Runs a periodic outbox reconciler (`outbox_events`) to recover any events missed if Redis temporarily disconnects.

---

## Data Model (PostgreSQL + Sequelize)

PostgreSQL is the **single source of truth**; Redis is used strictly for Pub/Sub fan-out, caching, rate limiting, BullMQ queues, and simulator locking.

```mermaid
erDiagram
    users ||--o{ predictions : submits
    users ||--o{ leaderboard : ranks
    users ||--o{ chat_messages : posts
    teams ||--o{ players : has
    matches ||--o{ match_games : cycles
    match_games ||--o{ innings : contains
    innings ||--o{ balls : records
    innings ||--o{ overs : tracks
    innings ||--o{ batting_stats : aggregates
    innings ||--o{ bowling_stats : aggregates
    balls ||--o| commentaries : has
```

### Key Integrity Constraints
- `balls`: `UNIQUE (match_id, seq)` — prevents duplicate sequence numbers.
- `overs`: `UNIQUE (innings_id, over_number)` — single lockable row per over for race-free prediction locking.
- `predictions`: `UNIQUE (user_id, innings_id, over_number)` — enforces one prediction per fan per over.
- `leaderboard`: `UNIQUE (match_id, user_id)` — atomic upsert/scoring with `current_streak`, `best_streak`, and `achievements`.
- `commentaries`: `UNIQUE (ball_id)` — prevents duplicate commentary rows per ball.

---

## Key Trade-Offs & Design Decisions

1. **Native `ws` over Socket.IO**:
   - *Choice*: Native `ws` at `/ws?matchId=demo&since=0`.
   - *Trade-off*: Fewer built-in rooms abstractions, but guarantees protocol compatibility with standard WebSocket clients and automated contract tests, plus direct control over `bufferedAmount` backpressure and `seq` deduplication.
2. **Modular Monolith + Separate Simulator/Worker over Microservices**:
   - *Choice*: Single backend codebase deployed as distinct `api`, `simulator`, and `worker` containers.
   - *Trade-off*: Shared Sequelize models and zero network-hop overhead between domain engines, while still isolating CPU/network-bound AI jobs and singleton simulation from HTTP/WS serving.
3. **Async AI Commentary + Deterministic Fallback**:
   - *Choice*: Store deterministic commentary immediately in the ball transaction, then upgrade asynchronously via BullMQ + Gemini/Groq.
   - *Trade-off*: Commentary may arrive a fraction of a second after the ball event when AI-enhanced, but live score updates remain sub-second even if LLM APIs are slow or rate-limited.
4. **Tool-Based Grounded Q&A over Text-to-SQL**:
   - *Choice*: Predefined read-only TypeScript/Sequelize query functions (`getTopScorer`, `getBestBowler`, `getExtrasAndBoundaries`, etc.) rather than LLM-generated SQL.
   - *Trade-off*: Narrower ad-hoc query flexibility, but eliminates SQL injection, prompt injection, and hallucinated statistics.
5. **Partial-Over Prediction Policy**:
   - If an innings ends before 6 legal balls are bowled in an over (all-out or target chased), pending predictions for that incomplete over are marked `VOID` (`0` points) rather than partially scored.

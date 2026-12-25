# Krikbuzz Live — Real-Time AI-Powered Cricket Match Centre

A full-stack, real-time T20 cricket match centre built with **React + Vite**, **Node.js + Express**, **MongoDB (Mongoose)**, **Native WebSockets (`ws`)**, optional **Redis Pub/Sub**, and **grounded Groq/Gemini AI**.

> **Note:** The always-live `demo` match (India vs Australia) is a simulated T20 cricket feed clearly labeled in the UI.

## Key Features

- **M1 · Auth & Role-Based Authorization**: JWT auth, `bcryptjs` password hashing, strict Zod validation, rate-limited login/signup, server-enforced `fan` role on all public signups, env-based admin seeding script, HTTP 403 for fan access to admin endpoints.
- **M2 · Always-Live Cricket Engine & Simulator**: Auto-starts on server boot, generates 1 delivery every 3 seconds even with zero viewers, full T20 rules (wides, no-balls, strike rotation, wickets, bowler rotation, chase/target/result), atomic persistence with strictly increasing global `seq`, auto-restarts with incremented `cycle` while never resetting `seq`, DB lease prevents overlapping/duplicate simulators.
- **M3 · Native WebSocket (`ws`) + Race-Condition-Safe Replay**: Exact `/ws?matchId=demo&since=0` endpoint, room-based broadcasting, ping/pong heartbeat, backpressure protection, bounded replay buffer with MongoDB fallback, watermark + live buffering algorithm preventing out-of-order or lost deliveries, exponential-backoff reconnect & REST gap recovery on frontend.
- **M4 · Over Predictions & Live Leaderboard**: Predict `0-5`, `6-10`, or `11+` runs before an over starts; locks immediately on the first delivery (including illegal deliveries); unique compound index prevents duplicates under concurrency; idempotent compare-and-swap settlement (10 / 3 / 0 pts); live WebSocket leaderboard updates.
- **M5 · Real-Time Moderated Fan Chat**: Exact sliding-window rate limit (5 attempts / user / 10 seconds → HTTP 429), structured JSON AI moderation covering English + Hindi/Hinglish abuse (blocked → HTTP 422), prompt-injection defense, fail-closed policy (moderation outage → HTTP 503), plain-text XSS-safe rendering.
- **M6A · Non-Blocking AI Ball-by-Ball Commentary**: Async durable DB-backed worker with restart recovery, bounded concurrency, retry backoff, strict hallucination validator, verified template fallback, explicit `ai` vs `fallback` indicator.
- **M6B · Grounded Ask the Match Assistant**: Allowlisted intent classification, exact MongoDB-backed stat calculation, numeric fidelity check, prompt-injection protection, safe refusal for unsupported questions, sequence number attribution.
- **M7 · Premium Responsive UI/UX + PWA**: Dark/light mode, desktop multi-column dashboard + mobile tab navigation, Recharts over-by-over chart, skeleton loaders, toasts, live status badges (`Connected`, `Reconnecting`, `Catching up`, `Offline`), installable PWA with offline cached last-known scorecard, Web Speech API voice input & TTS fallback.
- **G1 & G2**: Optional Redis pub/sub multi-instance scaling and async AI Innings Summaries.

## Architecture Overview

```mermaid
flowchart LR
  Sim["Match Simulator\n(India vs Australia)"] --> Engine["Pure Cricket Engine"]
  Engine --> DB[("MongoDB\n(Match, Ball, Prediction, Chat, User)")]
  Sim --> Bus["EventBus\n(Local + Optional Redis Pub/Sub)"]
  Sim --> Worker["Async Commentary Worker\n(Durable DB Queue)"]
  Worker --> AI["Groq / Gemini LLM"]
  Worker --> DB
  Worker --> Bus
  Bus --> WS["Native WebSocket Server\n(/ws?matchId=demo&since=N)"]
  WS --> Client["React + Redux Client\n(Replay + Gap Recovery)"]
  Client --> API["Express REST API\n(Auth, Predictions, Chat, Ask, Admin)"]
  API --> DB
  API --> AI
```

## Monorepo Structure

```text
├── client/                 # React 18 + Vite + Tailwind + Redux Toolkit + Recharts
│   ├── public/             # PWA manifest, icon, service worker
│   └── src/
│       ├── components/     # Scoreboard, Commentary, Scorecard, Chart, Predictions, Chat, AI
│       ├── hooks/          # Native WebSocket hook with replay & gap recovery
│       ├── layouts/        # MainLayout
│       ├── pages/          # Home, MatchCentre, Login, Signup, AdminDashboard
│       ├── redux/          # authSlice, matchSlice, uiSlice
│       ├── services/       # Axios API client
│       └── utils/          # Formatters
├── server/                 # Node.js + Express + Mongoose + ws
│   ├── scripts/            # seed-admin.js, ws-load-test.js
│   ├── src/
│   │   ├── config/         # env, database, logger, redis
│   │   ├── controllers/    # REST handlers
│   │   ├── middleware/     # auth, errorHandler, rateLimits
│   │   ├── models/         # User, Match, Ball, Prediction, Chat, InningsSummary
│   │   ├── routes/         # authRoutes, matchRoutes, adminRoutes
│   │   ├── services/       # auth, prediction, chat, moderation, commentary, ask, summary, eventBus
│   │   ├── simulator/      # players, cricketEngine, matchSimulator
│   │   ├── utils/          # errors, validators, rng, metrics
│   │   ├── websocket/      # wsServer (native ws + replay)
│   │   ├── workers/        # commentaryWorker (durable queue)
│   │   ├── app.js
│   │   └── server.js
│   └── tests/              # Vitest + Supertest + WS integration tests
├── docs/                   # ARCHITECTURE, API, TESTING, DEPLOYMENT, INTERVIEW_GUIDE
└── docker-compose.yml
```

## Quick Start

### 1. Configure Environment Variables

Copy `.env.example` files and fill in your credentials:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Key backend variables:
- `MONGO_URI` — MongoDB connection string (local or MongoDB Atlas)
- `JWT_SECRET` — Strong random string (at least 16+ chars in production)
- `AI_PROVIDER` — `groq` (primary) or `gemini` (or `mock` for explicit local dev/test)
- `GROQ_API_KEY` / `GEMINI_API_KEY` — Your LLM API key
- `REDIS_URL` — Optional Redis URL for multi-instance WebSocket scaling
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` — Used only by `seed:admin`

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Seed Admin Account (Optional)

```bash
npm run seed:admin
```

### 4. Run Development Servers

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`
- WebSocket: `ws://localhost:5000/ws?matchId=demo&since=0`

### 5. Run With Docker Compose

```bash
docker compose up --build
```

## Automated Testing & Load Test

```bash
# Backend unit & integration tests (Vitest + Supertest + native WS)
npm test

# Production frontend build check
npm run build

# 50-client native WebSocket load test (with running server)
npm run load-test
```

### Measured Local Test Results

- **Backend Automated Tests (`npm --prefix server test`)**: **5/5 suites, 26/26 tests passed** (`cricketEngine`, `auth`, `predictions`, `websocket`, `aiAndChat`)
- **Frontend Production Build (`npm --prefix client run build`)**: **Passed** (`vite build`, 2452 modules transformed, 0 errors)
- **50-Client Native WebSocket Load Test (local `127.0.0.1`, 1s ball interval)**:
  - Connected clients: `50 / 50`
  - Expected / Actual events: `500 / 500`
  - Missing events: `0`
  - Duplicate events: `0`
  - Average latency: `12 ms`
  - P95 latency: `21 ms` (target: `< 1000 ms`)
  - Max latency: `22 ms`
  - Mid-run reconnect replay success: `true`

> Note: Deployed production latency should be measured separately against the live deployment URL using `API_BASE=https://... WS_URL=wss://... npm --prefix server run load-test`.

## Documentation

- [Architecture & Concurrency Design](docs/ARCHITECTURE.md)
- [REST & WebSocket API Contract](docs/API.md)
- [Testing & Load Testing Guide](docs/TESTING.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Interview Guide (10 Core Questions)](docs/INTERVIEW_GUIDE.md)

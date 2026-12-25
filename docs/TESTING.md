# Testing & Load Testing Guide

## Automated Test Suite

Run all backend tests (Vitest + Supertest + Native WebSocket + `mongodb-memory-server`):

```bash
npm --prefix server test
```

Test coverage includes:
- `tests/auth.test.js`: Health contract, signup/login, no `passwordHash` leakage, forced `fan` role, duplicate email 409, invalid password/JWT 401, fan blocked from `/simulate` 403, admin `/simulate` 200.
- `tests/cricketEngine.test.js`: Dot ball, wide, no-ball, over completion, strike rotation, `legalBalls/6` run rate formula, wicket replacement, chase completion, cycle restart preserving global `seq`.
- `tests/predictions.test.js`: Bucket scoring (10/3/0), valid & duplicate predictions, concurrent duplicate race safety, locking on illegal delivery, idempotent double-settlement prevention.
- `tests/websocket.test.js`: Multi-client monotonic broadcast, disconnect + concurrent tick replay order & deduplication, REST `/balls?since=` catch-up contract.
- `tests/aiAndChat.test.js`: Commentary hallucination rejection + verified fallback, grounded numeric Ask the Match answers, unsupported/prompt-injection refusals, Hinglish abuse 422, fail-closed moderation 503, exact 6th message in 10s HTTP 429.

## 50-Client Native WebSocket Load Test

Start the backend server (with simulator running), then run:

```bash
npm --prefix server run load-test
```

Measures:
- Connected clients / target (50)
- Total generated balls
- Expected vs actual received events
- Missing events (must be 0)
- Duplicate events (must be 0)
- Avg, P95, and max delivery latency (P95 must be < 1000ms)
- Mid-run disconnect & reconnect replay success

> **Distinction:** Results recorded on `localhost` validate application broadcast efficiency and replay correctness locally. Deployed latency must be measured separately against the production URL using `API_BASE=https://... WS_URL=wss://... npm --prefix server run load-test`.

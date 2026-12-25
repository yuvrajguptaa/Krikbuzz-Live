# Architecture — Krikbuzz Live

## High-Level Components

1. **Pure Cricket Engine (`server/src/simulator/cricketEngine.js`)**
   - Stateless transition function `applyDelivery(matchState, options)` returning `{ nextState, ballEvent, settledOver, overJustLocked, inningsCompleted, matchCompleted }`.
   - Zero database or I/O side effects, allowing 100% deterministic seeded testing with Mulberry32 PRNG.
   - Run rate is always computed from `legalBalls / 6`, never decimal overs.

2. **Serialized Always-Live Simulator (`server/src/simulator/matchSimulator.js`)**
   - Per-match in-memory mutex (`runningTick`) prevents overlapping ticks inside a process.
   - MongoDB lease (`simulatorLease.owner`, `simulatorLease.expiresAt`) ensures only one instance generates deliveries for `demo` in multi-instance deployments.
   - Atomic persistence via `withTransaction()` (when connected to a MongoDB replica set / Atlas) paired with optimistic concurrency check (`{ matchId, lastSeq: matchDoc.lastSeq }`) and unique index `{ matchId: 1, seq: 1 }`.
   - Restarts cycle automatically when a match finishes while strictly preserving global `lastSeq`.

3. **Native WebSocket Server & Replay (`server/src/websocket/wsServer.js`)**
   - Built directly on `ws` (no Socket.IO).
   - Race-condition-safe 7-step replay:
     1. Register socket in `buffering` mode.
     2. Capture MongoDB `watermark` (`match.lastSeq`).
     3. Query `Ball` with `since < seq <= watermark` sorted ascending.
     4. Send missed balls in ascending order, updating `client.lastSentSeq`.
     5. Buffer live broadcasts arriving during replay (bounded to 500 frames; overflow triggers DB re-query).
     6. Flush buffered ball events in ascending order, deduplicating any `seq <= lastSentSeq`.
     7. Switch client to `live` mode.
   - 25-second ping/pong heartbeat terminates unresponsive sockets; 2 MB `bufferedAmount` backpressure limit drops slow consumers cleanly so they reconnect & replay from MongoDB.

4. **Prediction Locking & Settlement (`server/src/services/predictionService.js`)**
   - Over locks immediately on the very first ball event for that over — **including illegal deliveries** (`wide` / `noball`).
   - Database unique compound index `{ userId, matchId, cycle, innings, over }` guarantees a single prediction per user per over even under simultaneous requests.
   - Post-create race check rolls back if a ball committed concurrently.
   - Settlement uses atomic conditional update `{ _id, status: 'pending' } → { status: 'settled' }`.
   - Leaderboard is aggregated directly from settled predictions (source of truth), making double-counting impossible.
   - **Incomplete final over policy**: If an innings ends mid-over (all out or target chased), that over's summary is finalized and its predictions settle using the runs actually scored in that incomplete over.

5. **Non-Blocking AI Commentary Pipeline (`server/src/workers/commentaryWorker.js`)**
   - Simulator persists ball → broadcasts immediately → enqueues job.
   - Durable MongoDB job state (`commentaryStatus: 'pending' | 'processing' | 'ai' | 'fallback' | 'failed'`) allows recovery after process restarts.
   - Bounded concurrency (`AI_MAX_CONCURRENCY`), timeout (`AI_TIMEOUT_MS`), exponential retry backoff, and hallucination filter blocking invented speeds, shot directions, crowd reactions, records, etc.

6. **Grounded Ask the Match (`server/src/services/askMatchService.js`)**
   - Deterministic allowlisted intent classifier (`top_scorer`, `most_wickets`, `current_score`, `current_run_rate`, `required_run_rate`, `runs_needed`, `most_expensive_over`, `last_five_overs`, `highest_strike_rate`, `highest_partnership`, `boundaries`, `match_summary`).
   - Prompt-injection patterns immediately return refusal message.
   - Exact numbers are computed in Node.js from MongoDB documents; optional LLM rephrasing is verified to preserve every numeric value.

7. **Optional Redis Pub/Sub Scaling (`server/src/services/eventBus.js`)**
   - In single-instance mode (no `REDIS_URL`), emits locally via `EventEmitter`.
   - With `REDIS_URL`, publishes committed events to `krikbuzz:events:<matchId>`; sibling instances subscribe and fan out to local WebSocket rooms while ignoring self-originated frames. Redis pub/sub is strictly ephemeral; MongoDB remains the sole durable replay store.

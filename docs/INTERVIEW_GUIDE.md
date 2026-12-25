# Krikbuzz Live — Technical Interview Guide

## 1. How does a reconnecting fan receive missed balls?
On connect to `/ws?matchId=demo&since=100`, the server immediately registers the socket in **buffering mode** *before* querying MongoDB's latest committed sequence (`watermark`). It replays all persisted balls with `100 < seq <= watermark` in ascending order, while buffering any new live deliveries arriving during replay (bounded to 500 items; overflow triggers a fresh DB re-query). Once replay finishes, buffered ball events are sorted ascending, deduplicated (`seq <= lastSentSeq`), flushed, and the client flips to **live mode**. The frontend also tracks `lastSeq` and triggers REST catch-up (`GET /api/matches/:id/balls?since=...`) if any sequence gap is detected.

## 2. How is the AI prevented from inventing statistics?
**Ask the Match** never feeds free-form DB queries or open-ended generation to the LLM. Every question passes through a deterministic allowlisted intent classifier (`top_scorer`, `most_wickets`, `current_run_rate`, etc.). Node.js executes exact aggregations over MongoDB and constructs the ground-truth answer. If an LLM rephrases the answer, a regex fidelity gate verifies that *every single number* matches the backend calculation; otherwise, the verified backend sentence is returned directly. Unsupported or prompt-injected queries return the exact refusal message.

**AI Commentary** runs through `validateCommentaryOutput()`, blocking invented shot directions, ball speeds, crowd reactions, stadium weather, or historical records, and falling back cleanly to verified templates.

## 3. What breaks first at 100,000 concurrent fans?
1. **Single-process Node.js event loop & RAM**: 100k open TCP/TLS WebSocket connections exceed practical single-instance fanout memory and JSON serialization CPU budget (~100k `ws.send` per ball).
2. **MongoDB replay stampede**: After a deploy or network blip, 100k clients reconnecting simultaneously could hammer `Ball.find()`.
3. **Mitigations**: Shard WebSocket gateways horizontally behind L7 load balancers using Redis/Kafka pub/sub; serialize each ball JSON payload *once* per room; cache recent balls (e.g. last 200) in Redis/memory; use jittered exponential backoff + CDN/edge caching for `GET /balls`.

## 4. How does Redis pub/sub enable horizontal scaling?
Each backend instance connects to Redis (`pubClient` + `subClient`) via `eventBus.js`. Only the simulator leader (protected by `simulatorLease` in MongoDB) writes balls to MongoDB and publishes to `krikbuzz:events:<matchId>`. Every API/WS instance receives the message (skipping self-originated frames) and fans it out to its local WebSocket clients. Redis pub/sub is strictly ephemeral; MongoDB stays the source of truth for replay.

## 5. How does prediction locking prevent race conditions?
Every over locks on its **very first delivery**, including illegal deliveries (wide/no-ball). When submitting a prediction, the API checks: (a) `match.predictionWindow.lockedOvers`, (b) `Ball.exists({ matchId, cycle, innings, over })`, (c) unique compound index `{ userId, matchId, cycle, innings, over }`, and (d) performs a post-create race check rolling back if a ball committed in the exact same millisecond.

## 6. Why was native WebSocket (`ws`) chosen over Socket.IO?
The assignment mandates native `/ws?matchId=demo&since=0` protocol compatibility and lightweight overhead. Native `ws` avoids Socket.IO's custom handshake/framing protocol, matches the browser's built-in `WebSocket` API directly, keeps payload framing minimal for high-fanout broadcasts, and gives us explicit control over backpressure (`ws.bufferedAmount`) and replay ordering.

## 7. How does AI commentary remain non-blocking?
The simulator pipeline strictly separates fast-path live delivery from slow LLM calls: generate → persist atomically → broadcast `ball` event immediately → enqueue async job in `commentaryWorker`. The worker processes jobs with bounded concurrency (`AI_MAX_CONCURRENCY`), strict timeout, retries, and persistent DB status (`pending`/`processing`/`ai`/`fallback`).

## 8. How is database consistency maintained?
We wrap ball insertion and match state updates in MongoDB transactions (`withTransaction()`) when running on a replica set/Atlas, combined with optimistic concurrency (`lastSeq: matchDoc.lastSeq` filter) and a unique compound index `{ matchId: 1, seq: 1 }`. Duplicate or stale ticks fail cleanly without corrupting state.

## 9. How are duplicate predictions prevented?
A MongoDB unique compound index `{ userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 }` rejects concurrent duplicate inserts with error code `11000` (mapped to HTTP 409). Settlement uses atomic compare-and-swap (`{ _id, status: 'pending' } → { status: 'settled' }`) and derives leaderboard points directly from settled predictions.

## 10. How does the simulator recover after a restart?
On boot, `matchSimulator.ensureDemoMatch('demo')` loads the persisted `Match` document from MongoDB — preserving `cycle`, `lastSeq`, `currentInnings`, `currentScore`, `inningsScorecards`, and `predictionWindow`. The next tick continues seamlessly at `lastSeq + 1`. Meanwhile, `commentaryWorker.recoverPendingJobs()` picks up any `pending` or stuck `processing` commentary jobs left behind before shutdown.

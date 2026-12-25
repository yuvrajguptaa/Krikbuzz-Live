# API & WebSocket Documentation

## Mandatory REST Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{"status":"ok"}` |
| `POST` | `/api/auth/signup` | Public | Registers a `fan` user (ignores submitted role). Returns `{ token, user }` |
| `POST` | `/api/auth/login` | Public | Authenticates user. Returns `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer | Restores authenticated session |
| `GET` | `/api/matches` | Public | Lists available matches |
| `GET` | `/api/matches/:id` | Public | Match details + latest innings summaries |
| `GET` | `/api/matches/:id/balls?since=0` | Public | Returns `{"balls":[...]}` in ascending `seq` order |
| `GET` | `/api/matches/:id/leaderboard` | Optional | Live leaderboard + `myRank` if authenticated |
| `POST` | `/api/matches/:id/predictions` | Bearer | Submit `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET` | `/api/matches/:id/predictions/me` | Bearer | Personal prediction history |
| `GET` | `/api/matches/:id/chat` | Public | Approved chat history |
| `POST` | `/api/matches/:id/chat` | Bearer | Send `{ text }`. 429 (>5/10s), 422 (blocked), 503 (mod unavailable) |
| `POST` | `/api/matches/:id/ask` | Optional | Grounded Q&A `{ question }` → `{ answer, intent, grounded, dataSeq }` |
| `POST` | `/api/matches/:id/simulate` | Admin | Manually step simulator (fan receives HTTP 403) |
| `GET` | `/api/admin/overview` | Admin | Simulator, WS, AI queue, moderation & error telemetry |
| `POST` | `/api/admin/simulator/control` | Admin | `{ action: "pause" \| "resume" \| "interval", intervalMs }` |

## Native WebSocket Protocol

Endpoint:

```text
ws://<host>/ws?matchId=demo&since=0
```

### Server → Client Event Types

- `replay_start` — `{ type, matchId, since, watermark }`
- `ball` — `{ type: "ball", matchId, seq, cycle, innings, over, ball, batter, bowler, totalRuns, isWicket, label, score, commentary, commentaryStatus, generatedAt }`
- `replay_complete` — `{ type, matchId, lastSeq }`
- `connected` — `{ type, matchId, lastSeq, watermark, mode: "live" }`
- `commentary` — `{ type: "commentary", matchId, seq, commentary, commentaryStatus, commentaryProvider }`
- `match_update` — `{ type: "match_update", matchId, cycle, currentInnings, status, currentScore, inningsScorecards, predictionWindow }`
- `prediction_window` — `{ type: "prediction_window", matchId, predictionWindow, lockedOver, cycle }`
- `leaderboard` — `{ type: "leaderboard", matchId, leaderboard }`
- `chat` — `{ type: "chat", matchId, message }`
- `innings_summary` — `{ type: "innings_summary", matchId, summary }`

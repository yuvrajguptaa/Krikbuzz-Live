# Deployment Guide

## Database (MongoDB Atlas)
1. Create a free M0+ cluster on MongoDB Atlas (replica set enabled by default, enabling multi-document transactions).
2. Add your server IP / `0.0.0.0/0` to Network Access and create a DB user.
3. Copy the SRV URI as `MONGO_URI`.

## Backend (Railway / Render — Persistent WebSocket Service)
1. Deploy `./server` as a Node 20+ web service (`npm start` → `node src/server.js`).
2. Configure environment variables from `server/.env.example`:
   - `NODE_ENV=production`
   - `MONGO_URI=<atlas-srv-uri>`
   - `JWT_SECRET=<64-char-random-secret>`
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
   - `AI_PROVIDER=groq` and `GROQ_API_KEY=<key>` (or `gemini` + `GEMINI_API_KEY`)
   - `SIMULATOR_ENABLED=true`, `BALL_INTERVAL_MS=3000`
   - Optional: `REDIS_URL=<upstash-or-redis-url>`
3. Verify `GET https://<backend>/api/health` returns `{"status":"ok"}`.
4. Run `npm --prefix server run seed:admin` with `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` set in a one-off job/shell.

## Frontend (Vercel)
1. Import the repo with Root Directory set to `client`.
2. Framework preset: **Vite** (`npm run build`, output `dist`).
3. Set environment variables:
   - `VITE_API_URL=https://<backend-domain>`
   - `VITE_WS_URL=wss://<backend-domain>`
4. `client/vercel.json` handles SPA client-side routing rewrites automatically.

## Local Docker Compose
```bash
docker compose up --build
```
Brings up MongoDB 7 (single-node replica set `rs0`), Redis 7, backend API/WS server, and Nginx-served frontend.

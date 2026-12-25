import WebSocket from 'ws';

const TARGET_WS_URL = process.env.WS_URL || 'ws://localhost:5000/ws?matchId=demo&since=0';
const CLIENT_COUNT = Number(process.env.CLIENT_COUNT || 50);
const DURATION_MS = Number(process.env.DURATION_MS || 12_000);
const API_BASE = process.env.API_BASE || 'http://localhost:5000';

async function getLatestSeq() {
  const res = await fetch(`${API_BASE}/api/matches/demo`);
  const data = await res.json();
  return data?.match?.lastSeq ?? 0;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runLoadTest() {
  console.log(`\nStarting Krikbuzz Live Native WebSocket Load Test`);
  console.log(`Target: ${TARGET_WS_URL}`);
  console.log(`Clients: ${CLIENT_COUNT} | Duration: ${DURATION_MS}ms\n`);

  const startSeq = await getLatestSeq();
  const wsUrlWithSince = TARGET_WS_URL.replace(/since=\d+/, `since=${startSeq}`);

  const clients = [];
  const clientStats = new Map();
  const latencies = [];
  let duplicates = 0;
  let globalMaxSeq = startSeq;
  const seenGlobalSeqs = new Set();

  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, idx) => {
      return new Promise((resolve) => {
        const ws = new WebSocket(wsUrlWithSince);
        const state = { id: idx, seqs: new Set(), dupes: 0, connected: false, lastSeq: startSeq };
        clientStats.set(idx, state);

        ws.on('open', () => {
          state.connected = true;
          resolve();
        });

        ws.on('error', (err) => {
          console.error(`Client ${idx} error:`, err.message);
          resolve();
        });

        ws.on('message', (raw) => {
          try {
            const msg = JSON.parse(raw.toString());
            if (msg.type === 'ball') {
              const recvTime = Date.now();
              if (state.seqs.has(msg.seq)) {
                state.dupes += 1;
                duplicates += 1;
              } else {
                state.seqs.add(msg.seq);
                state.lastSeq = Math.max(state.lastSeq, msg.seq);
                seenGlobalSeqs.add(msg.seq);
                globalMaxSeq = Math.max(globalMaxSeq, msg.seq);

                if (msg.generatedAt && !msg.replayed) {
                  const sentTime = new Date(msg.generatedAt).getTime();
                  if (!Number.isNaN(sentTime)) {
                    latencies.push(Math.max(0, recvTime - sentTime));
                  }
                }
              }
            }
          } catch {
            // ignore
          }
        });

        clients.push(ws);
      });
    })
  );

  const connectedClients = Array.from(clientStats.values()).filter((c) => c.connected).length;
  console.log(`Connected clients: ${connectedClients}/${CLIENT_COUNT}`);

  // Test mid-run reconnection replay on client 0
  let replaySuccess = false;
  const testDisconnectAt = Math.floor(DURATION_MS / 2);
  setTimeout(async () => {
    const c0 = clients[0];
    const s0 = clientStats.get(0);
    if (!c0 || !s0) return;
    const savedSeq = s0.lastSeq;
    c0.close();
    await new Promise((r) => setTimeout(r, 2500));

    const reWs = new WebSocket(TARGET_WS_URL.replace(/since=\d+/, `since=${savedSeq}`));
    const replayedSeqs = new Set();
    reWs.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') {
        if (!s0.seqs.has(msg.seq)) {
          s0.seqs.add(msg.seq);
          s0.lastSeq = Math.max(s0.lastSeq, msg.seq);
          replayedSeqs.add(msg.seq);
        }
      }
      if (msg.type === 'connected') {
        replaySuccess = true;
      }
    });
    clients[0] = reWs;
  }, testDisconnectAt);

  await new Promise((r) => setTimeout(r, DURATION_MS));

  // Wait briefly for trailing frames
  await new Promise((r) => setTimeout(r, 800));

  for (const ws of clients) {
    try {
      ws.close();
    } catch {
      // ignore
    }
  }

  const totalGenerated = seenGlobalSeqs.size;
  const expectedReceived = connectedClients * totalGenerated;
  let actualReceived = 0;
  let missingEvents = 0;

  for (const state of clientStats.values()) {
    if (!state.connected) continue;
    actualReceived += state.seqs.size;
    for (const seq of seenGlobalSeqs) {
      if (!state.seqs.has(seq)) missingEvents += 1;
    }
  }

  const sortedLatencies = latencies.sort((a, b) => a - b);
  const avgLatency = sortedLatencies.length
    ? Math.round(sortedLatencies.reduce((a, b) => a + b, 0) / sortedLatencies.length)
    : 0;
  const p95Latency = percentile(sortedLatencies, 95);
  const maxLatency = sortedLatencies.length ? sortedLatencies[sortedLatencies.length - 1] : 0;

  const summary = {
    environment: /localhost|127\.0\.0\.1/.test(API_BASE) ? 'local' : 'deployed',
    connectedClients,
    startSeq,
    endSeq: globalMaxSeq,
    totalGeneratedBalls: totalGenerated,
    expectedReceivedEvents: expectedReceived,
    actualReceivedEvents: actualReceived,
    missingEvents,
    duplicateEvents: duplicates,
    avgLatencyMs: avgLatency,
    p95LatencyMs: p95Latency,
    maxLatencyMs: maxLatency,
    reconnectReplaySuccess: replaySuccess,
  };

  console.log('\n=== WebSocket Load Test Results ===');
  console.log(JSON.stringify(summary, null, 2));

  const failed =
    connectedClients < CLIENT_COUNT ||
    missingEvents > 0 ||
    duplicates > 0 ||
    p95Latency > 1000;

  if (failed) {
    console.error('\nLOAD TEST FAILED threshold checks.');
    process.exit(1);
  }
  console.log('\nLOAD TEST PASSED.');
}

runLoadTest().catch((err) => {
  console.error('Load test crashed:', err);
  process.exit(1);
});

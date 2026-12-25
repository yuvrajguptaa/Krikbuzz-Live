import http from 'http';
import { execFile } from 'child_process';
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { createApp } from '../src/app.js';
import { wsServer } from '../src/websocket/wsServer.js';
import { matchSimulator } from '../src/simulator/matchSimulator.js';
import { commentaryWorker } from '../src/workers/commentaryWorker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 5055;

const WINDOWS_MONGOD = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';

async function main() {
  const opts = fs.existsSync(WINDOWS_MONGOD) ? { binary: { systemBinary: WINDOWS_MONGOD } } : undefined;
  const mongo = await MongoMemoryServer.create(opts);
  await connectDatabase(mongo.getUri());

  const app = createApp();
  const server = http.createServer(app);
  wsServer.attach(server);
  commentaryWorker.start();

  await matchSimulator.ensureDemoMatch('demo');
  matchSimulator.setIntervalMs(1000);
  await matchSimulator.start('demo');

  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

  let exitCode = 0;
  try {
    await new Promise((resolve) => {
      execFile(
        process.execPath,
        [path.join(__dirname, 'ws-load-test.js')],
        {
          env: {
            ...process.env,
            API_BASE: `http://127.0.0.1:${PORT}`,
            WS_URL: `ws://127.0.0.1:${PORT}/ws?matchId=demo&since=0`,
            CLIENT_COUNT: '50',
            DURATION_MS: '8000',
          },
        },
        (err, stdout, stderr) => {
          console.log(stdout);
          if (stderr) console.error(stderr);
          if (err) exitCode = 1;
          resolve();
        }
      );
    });
  } finally {
    matchSimulator.stop();
    commentaryWorker.stop();
    await wsServer.close();
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
    await mongo.stop();
  }

  process.exit(exitCode);
}

main().catch((err) => {
  console.error('Local load test failed:', err);
  process.exit(1);
});

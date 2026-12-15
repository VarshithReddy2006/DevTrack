import { createServer } from 'node:net';
import concurrently from 'concurrently';

const frontendHost = 'localhost';
const backendHost = '127.0.0.1';
const portAttempts = 20;

function canBind(host, port) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (error) => {
      if (error.code === 'EADDRINUSE' || error.code === 'EACCES') {
        resolve(false);
      } else {
        reject(error);
      }
    });
    server.listen({ host, port }, () => {
      server.close((error) => error ? reject(error) : resolve(true));
    });
  });
}

async function findPort(host, preferredPort) {
  for (let port = preferredPort; port < preferredPort + portAttempts; port++) {
    if (await canBind(host, port)) return port;
  }
  throw new Error(`No free port on ${host} between ${preferredPort} and ${preferredPort + portAttempts - 1}`);
}

async function startDev() {
  const [frontendPort, backendPort] = await Promise.all([
    findPort(frontendHost, 5173),
    findPort(backendHost, 3001),
  ]);
  const frontendOrigin = `http://${frontendHost}:${frontendPort}`;
  const backendOrigin = `http://${backendHost}:${backendPort}`;

  console.log(`DevTrack frontend ${frontendOrigin} -> API ${backendOrigin}`);
  const { result } = concurrently([
    {
      command: `npm --prefix frontend run dev -- --host ${frontendHost} --port ${frontendPort} --strictPort`,
      name: 'FRONTEND',
      prefixColor: 'blue',
      env: { DEVTRACK_DEV_API_TARGET: backendOrigin, VITE_API_BASE_URL: '/api' },
    },
    {
      command: 'npm run dev:backend',
      name: 'BACKEND',
      prefixColor: 'green',
      env: { HOST: backendHost, PORT: String(backendPort), CORS_ORIGIN: frontendOrigin },
    },
  ], { killOthers: ['success', 'failure'], prefix: 'name' });

  await result;
}

try {
  await startDev();
} catch (error) {
  if (error instanceof Error) console.error(`DevTrack startup failed: ${error.message}`);
  process.exitCode = 1;
}

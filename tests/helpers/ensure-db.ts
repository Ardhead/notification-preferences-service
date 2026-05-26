import { execSync } from 'child_process';
import { createConnection } from 'net';

function isPortOpen(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = createConnection(port, host, () => {
      sock.end();
      resolve(true);
    });
    sock.on('error', () => resolve(false));
  });
}

async function waitForPort(host: string, port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isPortOpen(host, port)) return;
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error(`Timed out waiting for ${host}:${port}`);
}

function run(cmd: string) {
  execSync(cmd, { stdio: 'inherit' });
}

async function main() {
  const started = !(await isPortOpen('localhost', 5432));

  if (started) {
    console.log('Starting PostgreSQL via docker compose...');
    run('docker compose up -d postgres');
    console.log('Waiting for PostgreSQL...');
    await waitForPort('localhost', 5432, 30_000);
    console.log('PostgreSQL ready');
  }

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      run('npx prisma migrate deploy');
      return;
    } catch {
      console.log('Migration failed, retrying in 3s...');
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  throw new Error('Timed out waiting for Prisma migrate to succeed');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});

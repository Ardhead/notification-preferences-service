#!/bin/sh
set -e

echo "Waiting for PostgreSQL..."
node -e "
const net = require('net');
const wait = () => {
  const s = net.connect(5432, 'postgres', () => { s.end(); process.exit(0); });
  s.on('error', () => { setTimeout(wait, 500); });
};
wait();
"
echo "PostgreSQL ready"

npx prisma migrate deploy
npx tsx prisma/seed.ts

exec npm run dev

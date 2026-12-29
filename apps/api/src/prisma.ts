import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { Pool, neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '@prisma/client';
import ws from 'ws';

// Required for Node.js environments to support WebSockets on port 443
neonConfig.webSocketConstructor = ws;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.warn('[Prisma] DATABASE_URL is not set. Database queries will fail until configured.');
}

// Tuned for free-tier 512MB RAM containers and Neon serverless pooler limits
const pool = new Pool({
  connectionString,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
});

// Prevent unhandled WebSocket errors from crashing Node when Neon suspends idle sockets
pool.on('error', (err) => {
  console.error('[Prisma/Neon Pool] Idle client error:', err?.message || err);
});

const adapter = new PrismaNeon(pool);

const prisma = new PrismaClient({ adapter });

export default prisma;

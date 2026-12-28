import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';

dotenv.config();

import authRoutes from './modules/auth/auth.routes';
import userRoutes from './modules/user/user.routes';
import accountRoutes from './modules/accounts/account.routes';
import categoryRoutes from './modules/categories/category.routes';
import transactionRoutes from './modules/transactions/transaction.routes';
import incomeRoutes from './modules/incomes/income.routes';
import budgetRoutes from './modules/budgets/budget.routes';
import insightRoutes from './modules/insights/insight.routes';
import savingsRoutes from './modules/savings/savings.routes';
import prisma from './prisma';
import { isDbUnreachableError, sanitizePublicErrorMessage } from './lib/errors';
import { isProductionEnvironment } from './lib/session';

const app = express();
const port = Number(process.env.PORT) || 5000;

app.set('trust proxy', 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Strict CORS allowlist with credentials
const allowedOrigins = new Set<string>(
  [
    process.env.APP_URL,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
    ...(isProductionEnvironment() ? [] : ['http://localhost:3000', 'http://127.0.0.1:3000']),
  ]
    .map((o) => o?.trim().replace(/\/+$/, ''))
    .filter((o): o is string => Boolean(o))
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl requests without Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      console.warn(`[CORS] Blocked origin: ${normalized}. Add it to APP_URL or CORS_ORIGINS.`);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

// Never cache API health or authenticated financial responses on CDNs/proxies
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Root route
app.get('/', (_req, res) => {
  res.json({
    app: 'Montra API',
    version: '1.0.0',
    status: 'running',
    message: 'Montra Money Tracker REST API is operational.',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      user: '/api/user',
      accounts: '/api/accounts',
      categories: '/api/categories',
      transactions: '/api/transactions',
      incomes: '/api/incomes',
      budgets: '/api/budgets',
      insights: '/api/insights',
      savings: '/api/savings',
    },
    time: new Date().toISOString(),
  });
});

// Health Check (DB-free so uptime pingers keep the API warm without waking Neon)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Montra API Service',
    time: new Date().toISOString(),
  });
});

// Database Readiness Check (isolates Neon connectivity vs API sleep)
app.get('/api/health/db', async (_req, res) => {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      db: 'connected',
      latencyMs: Date.now() - startedAt,
      time: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[Health/DB] Check failed:', err);
    const unreachable = isDbUnreachableError(err);
    res.status(503).json({
      status: 'error',
      db: unreachable ? 'unreachable' : 'error',
      errorCode: unreachable ? 'DB_UNREACHABLE' : 'INTERNAL_ERROR',
      latencyMs: Date.now() - startedAt,
      time: new Date().toISOString(),
    });
  }
});

// Register Modules
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/incomes', incomeRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/insights', insightRoutes);
app.use('/api/savings', savingsRoutes);

// Error Handling Middleware (never leaks stack traces or raw DB strings)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled Application Error:', err);
  const safeMessage = sanitizePublicErrorMessage(err?.message || 'Internal Server Error');
  res.status(err?.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
    error: safeMessage,
    message: safeMessage,
    errorCode: 'INTERNAL_ERROR',
  });
});

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`🚀 Montra API Server is running on port ${port}`);
});

server.on('error', (err: any) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`⚠️ Port ${port} is in use. Retrying or awaiting port release...`);
  } else {
    console.error('API server error:', err);
  }
});

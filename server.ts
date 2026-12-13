import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getEnvConfig } from './server/config/env.ts';
import { formatGeminiError } from './server/ai/gemini.ts';
import { connectDatabase } from './server/services/store.ts';
import { seedInitialDemoStudent } from './server/services/seed.ts';
import { authRateLimiter } from './server/middleware/auth.ts';
import authRoutes from './server/routes/authRoutes.ts';
import chatRoutes from './server/routes/chatRoutes.ts';
import documentRoutes from './server/routes/documentRoutes.ts';
import learningRoutes from './server/routes/learningRoutes.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const env = getEnvConfig();
  await connectDatabase();
  await seedInitialDemoStudent();

  const app = express();
  app.set('trust proxy', 1);

  // Explicit CORS allowlist if configured for separate frontend/backend deployment (e.g., Vercel + Render)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && env.corsOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'ai-studymate-api' });
  });

  app.use('/api/auth', authRateLimiter, authRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api', learningRoutes);

  // JSON error handler for /api/*
  app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = typeof err?.status === 'number' ? err.status : 500;
    const message = formatGeminiError(err);
    res.status(status).json({ error: message });
  });

  if (env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`AI StudyMate server running at http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AI StudyMate server:', err);
  process.exit(1);
});

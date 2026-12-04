import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { buildHealthPayload } from './server/handlers/health.ts';
import { handleAiClassify } from './server/handlers/classify.ts';
import { checkSingleInstanceRateLimit, createRequestId } from './server/security/rateLimit.ts';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(compression());
  app.use(express.json({ limit: '6mb' }));

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // API routes
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildHealthPayload());
  });

  app.post('/api/ai/classify', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = req.ip || 'local';
    const rate = checkSingleInstanceRateLimit(`ai:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      res.status(429).json({
        ok: false,
        requestId: createRequestId(),
        message: 'Too many requests. Please wait a minute.',
      });
      return;
    }
    const result = await handleAiClassify(req.body);
    res.status(result.status).json(result.body);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({
      ok: false,
      requestId: createRequestId(),
      message: 'API endpoint not found.',
    });
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`ReLoop server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ReLoop server:', err);
  process.exit(1);
});

import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createApiApp } from './server/app.ts';

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;

async function startServer() {
  const app = createApiApp();
  const distDir = path.resolve(process.cwd(), 'dist');
  const hasDistBuild = fs.existsSync(path.join(distDir, 'index.html'));
  const isDevLifecycle = process.env.npm_lifecycle_event === 'dev';
  const isStartLifecycle = process.env.npm_lifecycle_event === 'start';
  const useProductionStatic =
    !isDevLifecycle &&
    hasDistBuild &&
    (process.env.NODE_ENV === 'production' ||
      isStartLifecycle ||
      process.env.NODE_ENV !== 'development');

  if (!useProductionStatic) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Student Budget Manager server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import compression from 'compression';
import { createApp } from './app.js';

/**
 * Local server. In development Vite proxies /api here. With a built dist/ folder it also
 * serves the app, which is what `npm run preview`, Lighthouse and Playwright use.
 */
const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4511);
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dist = join(root, 'dist');

const server = express();
server.use(compression());
server.use(createApp({ secureCookies: false }));
if (existsSync(dist) && process.env.PORT) {
  server.use('/assets', express.static(join(dist, 'assets'), { immutable: true, maxAge: '1y' }));
  server.use(express.static(dist, { index: false }));
  server.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.setHeader('X-Robots-Tag', 'noindex');
    res.sendFile(join(dist, 'index.html'));
  });
}
server.listen(port, () => {
  console.log(`EinsITS portal API on http://localhost:${port}`);
});

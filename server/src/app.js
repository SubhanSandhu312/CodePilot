import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { requireClientHeader } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import auth from './routes/auth.js';
import projects from './routes/projects.js';
import versions from './routes/versions.js';
import share from './routes/share.js';
import ai from './routes/ai.js';
import learn from './routes/learn.js';
import dashboard from './routes/dashboard.js';
import admin from './routes/admin.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  // The built client loads Google sign-in and runs user code in srcdoc iframes,
  // which inherit this policy, so a restrictive CSP would break the preview.
  app.use(helmet({ contentSecurityPolicy: false, crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' } }));
  app.use(express.json({ limit: '3mb' }));
  app.use(cookieParser());

  app.use('/api', requireClientHeader);
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', auth);
  app.use('/api/projects', projects);
  app.use('/api/projects/:id/versions', versions);
  app.use('/api/ai', ai);
  app.use('/api/learn', learn);
  app.use('/api/dashboard', dashboard);
  app.use('/api/admin', admin);
  app.use('/api', share);
  app.use('/api', notFound);

  const dist = path.resolve(fileURLToPath(import.meta.url), '../../../client/dist');
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*splat}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { config } from './config.js';
import { rateLimit } from './middleware/rateLimit.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { libraryRoutes } from './routes/library.js';
import { proxyRoutes } from './routes/proxy.js';

export function createApp() {
  const app = new Hono();

  app.use('*', logger());
  app.use(
    '*',
    secureHeaders({
      crossOriginResourcePolicy: 'cross-origin', // Allow proxied images to load from web origin
    })
  );

  app.use(
    '/api/*',
    cors({
      origin: (origin) => {
        const configured = config.corsOrigin;
        if (!configured || configured === '*') return origin || '*';
        const allowed = configured.split(',').map((s) => s.trim());
        return allowed.includes(origin) ? origin : allowed[0];
      },
      credentials: true,
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(
    '/api/v1/auth/*',
    rateLimit({ windowMs: 60_000, max: 30, keyPrefix: 'auth' })
  );
  app.use(
    '/api/v1/proxy/*',
    rateLimit({ windowMs: 60_000, max: 240, keyPrefix: 'proxy' })
  );

  app.get('/health', (c) => {
    return c.json({ status: 'ok', service: 'toontoday-api' });
  });

  app.route('/api/v1/auth', authRoutes);
  app.route('/api/v1/proxy', proxyRoutes);
  app.route('/api/v1', catalogRoutes);
  app.route('/api/v1', libraryRoutes);

  app.onError((err, c) => {
    console.error('[toontoday-api error]', err);
    return c.json(
      {
        error: config.isProduction
          ? 'Internal Server Error'
          : err.message || 'Internal Server Error',
      },
      500
    );
  });

  return app;
}

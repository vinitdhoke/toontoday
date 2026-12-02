import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { config } from './config.js';
import { getDb } from './db/index.js';

// Ensure DB schema is initialized on startup
getDb();

const app = createApp();

serve(
  {
    fetch: app.fetch,
    port: config.port,
  },
  (info) => {
    console.log(`toontoday API listening on http://localhost:${info.port}`);
  }
);

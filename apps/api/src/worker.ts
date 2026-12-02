import { createApp } from './app.js';

let app: ReturnType<typeof createApp> | null = null;

export default {
  async fetch(request: Request, env: Record<string, string>) {
    (globalThis as any).__CF_ENV__ = env;
    if (!app) {
      app = createApp();
    }
    return app.fetch(request, env as any);
  },
};

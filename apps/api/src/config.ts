const envGet = (k: string) =>
  ((globalThis as any).__CF_ENV__ as Record<string, string | undefined> | undefined)?.[k] ??
  process.env[k];
const isProduction = envGet('NODE_ENV') === 'production';

function resolveJwtSecret(): string {
  const envSecret = envGet('JWT_SECRET');
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (isProduction) {
    return envSecret || 'toontoday-worker-secret-key-please-set-32chars';
  }
  if (envSecret) {
    console.warn('[toontoday-api] Warning: JWT_SECRET is shorter than 32 characters.');
    return envSecret;
  }
  return 'toontoday-dev-only-secret-do-not-use-in-prod';
}

export const config = {
  isProduction,
  port: Number(envGet('PORT') ?? 4000),
  get corsOrigin() {
    return envGet('CORS_ORIGIN') ?? 'http://localhost:3000';
  },
  get publicApiUrl() {
    return envGet('PUBLIC_API_URL') ?? 'http://localhost:4000';
  },
  get frontendUrl() {
    return envGet('FRONTEND_URL') ?? 'http://localhost:3000';
  },
  dbPath: envGet('DB_PATH') ?? './data/toontoday.sqlite',
  jwtSecret: resolveJwtSecret(),
  googleClientId: envGet('GOOGLE_CLIENT_ID') ?? '',
  googleClientSecret: envGet('GOOGLE_CLIENT_SECRET') ?? '',
  googleRedirectUri:
    envGet('GOOGLE_REDIRECT_URI') ?? 'http://localhost:4000/api/v1/auth/google/callback',
  suwayomiUrl: (envGet('SUWAYOMI_URL') ?? '').replace(/\/+$/, ''),
  userAgent: 'toontoday/0.1.0 (https://github.com/toontoday)',
};

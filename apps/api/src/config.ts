const isProduction = process.env.NODE_ENV === 'production';

function resolveJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (isProduction) {
    throw new Error(
      'JWT_SECRET environment variable must be set (at least 32 characters) in production.'
    );
  }
  if (envSecret) {
    console.warn('[toontoday-api] Warning: JWT_SECRET is shorter than 32 characters.');
    return envSecret;
  }
  return 'toontoday-dev-only-secret-do-not-use-in-prod';
}

export const config = {
  isProduction,
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  publicApiUrl: process.env.PUBLIC_API_URL ?? 'http://localhost:4000',
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  dbPath: process.env.DB_PATH ?? './data/toontoday.sqlite',
  jwtSecret: resolveJwtSecret(),
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
  googleRedirectUri:
    process.env.GOOGLE_REDIRECT_URI ?? 'http://localhost:4000/api/v1/auth/google/callback',
  userAgent: 'toontoday/0.1.0 (https://github.com/toontoday)',
};

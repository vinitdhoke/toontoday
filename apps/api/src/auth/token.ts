import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';

export interface SessionPayload {
  userId: string;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signSessionToken(userId: string, ttlDays = 30): string {
  const payload: SessionPayload = {
    userId,
    exp: Date.now() + ttlDays * 24 * 60 * 60 * 1000,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = createHmac('sha256', config.jwtSecret).update(encoded).digest();
  return `${encoded}.${base64UrlEncode(sig)}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  const expectedSig = base64UrlEncode(
    createHmac('sha256', config.jwtSecret).update(encoded).digest()
  );

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encoded)) as SessionPayload;
    if (!payload.userId || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

// A device token is "<deviceId>.<signature>". The server signs it, so a phone
// can't invent new device IDs to get a fresh allowance; it has to ask for a new
// token, which is rate limited per IP address.

const sign = (secret: string, id: string) => createHmac('sha256', secret).update(`device:${id}`).digest('base64url');

export function issueToken(secret: string): { deviceId: string; token: string } {
  const deviceId = randomUUID();
  return { deviceId, token: `${deviceId}.${sign(secret, deviceId)}` };
}

export function verifyToken(secret: string, token: string | null | undefined): string | null {
  if (!token || token.length > 200) return null;
  const dot = token.indexOf('.');
  if (dot < 1) return null;
  const id = token.slice(0, dot);
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const given = Buffer.from(token.slice(dot + 1));
  const want = Buffer.from(sign(secret, id));
  return given.length === want.length && timingSafeEqual(given, want) ? id : null;
}

/** Store a keyed hash of the IP, never the IP itself. */
export function hashIp(secret: string, ip: string): string {
  return createHmac('sha256', secret).update(`ip:${ip}`).digest('base64url').slice(0, 22);
}

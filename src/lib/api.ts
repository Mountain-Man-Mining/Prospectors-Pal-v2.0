import type { ApiError, IdentifyResponse, ModelResult, UsageInfo } from '../../shared/types';

const TOKEN_KEY = 'pp_device_token';
const USAGE_KEY = 'pp_usage';

export class ScanError extends Error {
  constructor(message: string, public code: ApiError['code'] | 'offline', public usage?: UsageInfo) { super(message); }
}

function readLS(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeLS(key: string, v: string | null) {
  try { v == null ? localStorage.removeItem(key) : localStorage.setItem(key, v); } catch { /* private mode */ }
}

export function cachedUsage(): UsageInfo | null {
  try { return JSON.parse(readLS(USAGE_KEY) ?? 'null'); } catch { return null; }
}
function rememberUsage(u?: UsageInfo) { if (u) writeLS(USAGE_KEY, JSON.stringify(u)); }

async function parse(res: Response): Promise<any> {
  const text = await res.text();
  try { return JSON.parse(text.trim()); } catch { throw new ScanError('Unexpected reply from the server.', 'upstream'); }
}

let tokenPromise: Promise<string> | null = null;
async function token(): Promise<string> {
  const t = readLS(TOKEN_KEY);
  if (t) return t;
  tokenPromise ??= (async () => {
    const res = await fetch('/api/session', { method: 'POST' });
    const body = await parse(res);
    if (!res.ok) throw new ScanError(body.error ?? 'Could not start a session.', body.code ?? 'upstream');
    writeLS(TOKEN_KEY, body.token);
    rememberUsage(body.usage);
    return body.token as string;
  })().finally(() => { tokenPromise = null; });
  return tokenPromise;
}

async function authed(path: string, init: RequestInit = {}, retry = true): Promise<any> {
  if (!navigator.onLine) throw new ScanError('No signal right now.', 'offline');
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${await token()}` } });
  } catch {
    throw new ScanError('Couldn\'t reach the server. Check your signal.', 'offline');
  }
  if (res.status === 401 && retry) { writeLS(TOKEN_KEY, null); return authed(path, init, false); }
  const body = await parse(res);
  rememberUsage(body.usage ?? (body.month ? body : undefined));
  if (!res.ok || body.error) throw new ScanError(body.error ?? 'Something went wrong.', body.code ?? 'upstream', body.usage);
  return body;
}

export async function getUsage(): Promise<UsageInfo> {
  return authed('/api/usage');
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export async function identify(photo: Blob): Promise<{ result: ModelResult; usage: UsageInfo }> {
  const image = await blobToBase64(photo);
  const body: IdentifyResponse = await authed('/api/identify', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ image, mediaType: 'image/jpeg' }),
  });
  return body;
}

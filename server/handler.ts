import type { ApiError, IdentifyResponse, UsageInfo } from '../shared/types';
import { callClaude } from './claude';
import { Config, costUsd, dayKey, maxScanCostUsd, monthKey, nextMonthStart } from './config';
import type { KV } from './store';
import { hashIp, issueToken, verifyToken } from './token';

export interface Deps {
  cfg: Config;
  kv: KV;
  ip: string;
  now: () => Date;
  fetchImpl?: typeof fetch;
}

interface Spend { spent: number; scans: number }
interface Lock { until: number }

const MAX_IMAGE_B64 = 2_000_000; // ~1.5 MB of JPEG; the app sends ~150-400 KB
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const LOCK_MS = 70_000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (status: number, code: ApiError['code'], error: string, usage?: UsageInfo) => json({ error, code, usage } satisfies ApiError, status);

const round = (n: number) => Math.round(n * 10000) / 10000;

function keys(cfg: Config, deviceId: string, ip: string, now: Date) {
  const m = monthKey(now);
  return { user: `spend/${m}/u/${deviceId}`, ip: `spend/${m}/ip/${hashIp(cfg.tokenSecret, ip)}`, global: `spend/${m}/all`, lock: `lock/${deviceId}` };
}

async function readSpend(kv: KV, key: string): Promise<Spend> {
  return (await kv.get<Spend>(key)) ?? { spent: 0, scans: 0 };
}

async function addSpend(kv: KV, key: string, delta: number, scans = 0) {
  const s = await readSpend(kv, key);
  await kv.set<Spend>(key, { spent: round(Math.max(0, s.spent + delta)), scans: s.scans + scans });
}

function usageInfo(cfg: Config, spent: number, now: Date): UsageInfo {
  const remaining = Math.max(0, cfg.userMonthlyLimitUsd - spent);
  const typicalScan = costUsd(cfg, 2500, 450);
  const reserve = maxScanCostUsd(cfg);
  return {
    month: monthKey(now),
    spentUsd: round(spent),
    limitUsd: cfg.userMonthlyLimitUsd,
    remainingUsd: round(remaining),
    scansLeftEstimate: remaining < reserve ? 0 : Math.max(1, Math.floor((remaining - reserve) / typicalScan) + 1),
    resetsOn: nextMonthStart(now),
  };
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const { cfg, kv } = deps;
  if (!cfg.apiKey || cfg.tokenSecret.length < 32) {
    return fail(500, 'upstream', 'Server is not configured (ANTHROPIC_API_KEY / TOKEN_SECRET).');
  }
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  const now = deps.now();

  // ── New device token
  if (path === '/api/session' && req.method === 'POST') {
    const k = `devices/${dayKey(now)}/${hashIp(cfg.tokenSecret, deps.ip)}`;
    const count = (await kv.get<number>(k)) ?? 0;
    if (count >= cfg.newDevicesPerIpPerDay) return fail(429, 'rate_limited', 'Too many new devices from this network today. Try again tomorrow.');
    await kv.set(k, count + 1);
    const { token } = issueToken(cfg.tokenSecret);
    return json({ token, usage: usageInfo(cfg, 0, now) });
  }

  const deviceId = verifyToken(cfg.tokenSecret, req.headers.get('authorization')?.replace(/^Bearer\s+/i, ''));
  if (!deviceId) return fail(401, 'unauthorized', 'Missing or invalid device token.');
  const k = keys(cfg, deviceId, deps.ip, now);

  // ── Remaining allowance
  if (path === '/api/usage' && req.method === 'GET') {
    return json(usageInfo(cfg, (await readSpend(kv, k.user)).spent, now));
  }

  if (path !== '/api/identify' || req.method !== 'POST') return fail(404, 'bad_request', 'Not found.');

  // ── Identify
  let body: any;
  try { body = await req.json(); } catch { return fail(400, 'bad_request', 'Body must be JSON.'); }
  const data = typeof body?.image === 'string' ? body.image : '';
  const mediaType = typeof body?.mediaType === 'string' ? body.mediaType : '';
  if (!data || data.length > MAX_IMAGE_B64 || !MEDIA_TYPES.includes(mediaType) || !/^[A-Za-z0-9+/=]+$/.test(data.slice(0, 2000))) {
    return fail(400, 'bad_request', 'Send one JPEG, PNG or WebP image under 1.5 MB.');
  }

  const lock = await kv.get<Lock>(k.lock);
  if (lock && lock.until > now.getTime()) return fail(429, 'busy', 'A scan is already running on this device. Wait for it to finish.');

  const [user, ipSpend, all] = await Promise.all([readSpend(kv, k.user), readSpend(kv, k.ip), readSpend(kv, k.global)]);
  const reserve = maxScanCostUsd(cfg);
  if (user.spent + reserve > cfg.userMonthlyLimitUsd) {
    return fail(402, 'limit_reached', `You've used this month's $${cfg.userMonthlyLimitUsd.toFixed(2)} of scans. It resets on ${nextMonthStart(now)}.`, usageInfo(cfg, user.spent, now));
  }
  if (ipSpend.spent + reserve > cfg.ipMonthlyLimitUsd) {
    return fail(429, 'rate_limited', 'Your network has reached its monthly scan allowance.', usageInfo(cfg, user.spent, now));
  }
  if (all.spent + reserve > cfg.globalMonthlyLimitUsd) {
    return fail(503, 'service_cap', 'Scanning is paused for the rest of the month. Your saved finds and field tests still work.', usageInfo(cfg, user.spent, now));
  }

  // Hold the worst-case cost before calling, so parallel requests can't overshoot.
  await kv.set<Lock>(k.lock, { until: now.getTime() + LOCK_MS });
  await Promise.all([addSpend(kv, k.user, reserve), addSpend(kv, k.ip, reserve), addSpend(kv, k.global, reserve)]);

  const work = (async (): Promise<IdentifyResponse | ApiError> => {
    try {
      const call = await callClaude(cfg, { data, mediaType }, deps.fetchImpl);
      const actual = costUsd(cfg, call.inputTokens, call.outputTokens);
      const delta = actual - reserve;
      const counted = call.result ? 1 : 0;
      await Promise.all([addSpend(kv, k.user, delta, counted), addSpend(kv, k.ip, delta, counted), addSpend(kv, k.global, delta, counted)]);
      const usage = usageInfo(cfg, (await readSpend(kv, k.user)).spent, now);
      if (!call.result) {
        console.error('identify failed', call.error);
        return { error: 'The identification service had a problem. Please try again.', code: 'upstream', usage };
      }
      return { result: call.result, usage };
    } finally {
      await kv.delete(k.lock);
    }
  })();

  // Stream: send a byte now and every few seconds so the platform's 60-second
  // streaming limit applies (not the shorter sync limit), then the JSON.
  // Leading spaces are valid JSON whitespace.
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(enc.encode(' '));
      const tick = setInterval(() => controller.enqueue(enc.encode(' ')), 4000);
      try {
        controller.enqueue(enc.encode(JSON.stringify(await work)));
      } catch (e) {
        console.error('identify crashed', e);
        controller.enqueue(enc.encode(JSON.stringify({ error: 'Unexpected server error.', code: 'upstream' } satisfies ApiError)));
      } finally {
        clearInterval(tick);
        controller.close();
      }
    },
  });
  return new Response(stream, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

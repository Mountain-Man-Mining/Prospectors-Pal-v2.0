import { describe, expect, it } from 'vitest';
import { loadConfig, maxScanCostUsd } from '../server/config';
import { handle } from '../server/handler';
import { MemoryKV } from '../server/store';
import { parseToolInput } from '../server/claude';

const env = { ANTHROPIC_API_KEY: 'sk-test', TOKEN_SECRET: 'x'.repeat(40) };
const IMG = 'A'.repeat(1000);

function fakeAnthropic(inputTokens = 2500, outputTokens = 450, opts: { fail?: boolean } = {}) {
  const calls: any[] = [];
  const f = (async (_url: any, init: any) => {
    calls.push(JSON.parse(init.body));
    if (opts.fail) return new Response(JSON.stringify({ error: { type: 'overloaded_error' } }), { status: 529 });
    return new Response(JSON.stringify({
      usage: { input_tokens: inputTokens, output_tokens: outputTokens },
      content: [{ type: 'tool_use', name: 'report_identification', input: {
        status: 'ok', photo_quality: 'good', photo_tip: '', summary: 'Brassy cubes.',
        candidates: [{ id: 'pyrite', name: 'Pyrite', visual_match: 'strong', evidence: 'cubic brassy crystals' },
          { id: 'gold', name: 'Gold', visual_match: 'weak', evidence: 'yellow color' }],
      } }],
    }), { status: 200 });
  }) as typeof fetch;
  return { f, calls };
}

function setup(extraEnv: Record<string, string> = {}, ip = '1.2.3.4') {
  const kv = new MemoryKV();
  const cfg = loadConfig({ ...env, ...extraEnv });
  const now = new Date('2026-12-15T12:00:00Z');
  const anth = fakeAnthropic();
  const call = (path: string, init: RequestInit = {}, fetchImpl = anth.f, from = ip) =>
    handle(new Request(`https://x.test${path}`, init), { cfg, kv, ip: from, now: () => now, fetchImpl });
  return { kv, cfg, call, anth };
}

async function session(call: any) {
  const r = await call('/api/session', { method: 'POST' });
  return (await r.json()).token as string;
}
// Reads the (streamed) body fully, as the app does; status 200 + error body counts as failure.
async function identify(call: any, token: string, f?: any, ip?: string): Promise<Response> {
  const r: Response = await call('/api/identify', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ image: IMG, mediaType: 'image/jpeg' }) }, f, ip);
  const text = await r.text();
  const status = r.status === 200 && JSON.parse(text).error ? 502 : r.status;
  return new Response(text, { status });
}

describe('server', () => {
  it('refuses to run without a key or secret', async () => {
    const kv = new MemoryKV();
    const r = await handle(new Request('https://x.test/api/session', { method: 'POST' }), { cfg: loadConfig({}), kv, ip: 'a', now: () => new Date() });
    expect(r.status).toBe(500);
  });

  it('rejects missing and forged tokens', async () => {
    const { call } = setup();
    expect((await call('/api/usage')).status).toBe(401);
    const t = await session(call);
    const forged = t.replace(/^.{8}/, '00000000');
    expect((await call('/api/usage', { headers: { authorization: `Bearer ${forged}` } })).status).toBe(401);
    expect((await call('/api/usage', { headers: { authorization: `Bearer ${t}` } })).status).toBe(200);
  });

  it('identifies, sends the key only to Anthropic, and charges actual cost', async () => {
    const { call, anth } = setup();
    const t = await session(call);
    const r = await identify(call, t);
    expect(r.status).toBe(200);
    const body = JSON.parse(await r.text());
    expect(body.result.candidates[0].id).toBe('pyrite');
    // 2500 in * $2/M + 450 out * $10/M = $0.0095
    expect(body.usage.spentUsd).toBeCloseTo(0.0095, 4);
    expect(anth.calls[0].messages[0].content[0].type).toBe('image');
    expect(JSON.stringify(body)).not.toContain('sk-test');
  });

  it('never lets one user exceed the monthly limit', async () => {
    const { call, cfg } = setup({ IP_MONTHLY_LIMIT_USD: '999' });
    const t = await session(call);
    const expensive = fakeAnthropic(5000, 1000); // worst case every time
    let ok = 0, last: Response | null = null;
    for (let i = 0; i < 200; i++) {
      last = await identify(call, t, expensive.f);
      if (last.status !== 200) break;
      ok++;
    }
    expect(last!.status).toBe(402);
    const used = ok * maxScanCostUsd(cfg);
    expect(used).toBeLessThanOrEqual(cfg.userMonthlyLimitUsd + 1e-9);
    const usage = await (await call('/api/usage', { headers: { authorization: `Bearer ${t}` } })).json();
    expect(usage.spentUsd).toBeLessThanOrEqual(1.5);
    expect(usage.scansLeftEstimate).toBe(0);
  });

  it('refunds the hold when the API call fails', async () => {
    const { call } = setup();
    const t = await session(call);
    const r = await identify(call, t, fakeAnthropic(0, 0, { fail: true }).f);
    expect(r.status).toBe(502);
    const body = JSON.parse(await r.text());
    expect(body.code).toBe('upstream');
    expect(body.usage.spentUsd).toBe(0);
  });

  it('a new month starts fresh', async () => {
    const kv = new MemoryKV();
    const cfg = loadConfig(env);
    let now = new Date('2026-12-31T23:00:00Z');
    const anth = fakeAnthropic(5000, 1000);
    const call = (p: string, init: RequestInit = {}) => handle(new Request(`https://x.test${p}`, init), { cfg, kv, ip: 'i', now: () => now, fetchImpl: anth.f });
    const t = await session(call);
    for (let i = 0; i < 100; i++) if ((await identify(call, t)).status !== 200) break;
    expect((await identify(call, t)).status).toBe(402);
    now = new Date('2027-01-01T00:01:00Z');
    expect((await identify(call, t)).status).toBe(200);
  });

  it('limits new devices per network per day', async () => {
    const { call } = setup({ NEW_DEVICES_PER_IP_PER_DAY: '3' });
    for (let i = 0; i < 3; i++) expect((await call('/api/session', { method: 'POST' })).status).toBe(200);
    expect((await call('/api/session', { method: 'POST' })).status).toBe(429);
  });

  it('caps a whole network and the whole app', async () => {
    const { call } = setup({ IP_MONTHLY_LIMIT_USD: '0.05', NEW_DEVICES_PER_IP_PER_DAY: '50' });
    let blocked = 0;
    for (let i = 0; i < 6; i++) {
      const t = await session(call);
      const r = await identify(call, t);
      if (r.status === 429) blocked++;
    }
    expect(blocked).toBeGreaterThan(0);
    const g = setup({ GLOBAL_MONTHLY_LIMIT_USD: '0.025' });
    const t1 = await session(g.call);
    await identify(g.call, t1);
    const t2 = await session(g.call);
    expect((await identify(g.call, t2, undefined, '9.9.9.9')).status).toBe(503);
  });

  it('rejects oversized or non-image uploads', async () => {
    const { call } = setup();
    const t = await session(call);
    const bad = (body: any) => call('/api/identify', { method: 'POST', headers: { authorization: `Bearer ${t}` }, body: JSON.stringify(body) });
    expect((await bad({ image: 'A'.repeat(2_100_000), mediaType: 'image/jpeg' })).status).toBe(400);
    expect((await bad({ image: IMG, mediaType: 'text/html' })).status).toBe(400);
    expect((await bad({ image: '<script>', mediaType: 'image/jpeg' })).status).toBe(400);
  });
});

describe('anthropic request', () => {
  it('does not force tool_choice (Sonnet 5.5 rejects it)', async () => {
    const { call, anth } = setup();
    const t = await session(call);
    await identify(call, t);
    expect(anth.calls[0].tool_choice.type).toBe('auto');
  });

  it('accepts a plain-JSON text answer if the model skips the tool', async () => {
    const { call } = setup();
    const t = await session(call);
    const textOnly = (async () => new Response(JSON.stringify({
      usage: { input_tokens: 2000, output_tokens: 300 },
      content: [{ type: 'text', text: 'Here you go: {"status":"ok","photo_quality":"good","photo_tip":"","summary":"Glassy.","candidates":[{"id":"quartz","name":"Quartz","visual_match":"strong","evidence":"glassy"}]}' }],
    }), { status: 200 })) as typeof fetch;
    const r = await identify(call, t, textOnly);
    expect(r.status).toBe(200);
    expect(JSON.parse(await r.text()).result.candidates[0].id).toBe('quartz');
  });
});

describe('model output parsing', () => {
  it('maps unknown ids to other, drops junk and caps length', () => {
    const r = parseToolInput({ status: 'ok', photo_quality: 'nope', candidates: [
      { id: 'PYRITE', name: 'x', visual_match: 'strong', evidence: 'e'.repeat(500) },
      { id: 'unobtainium', name: 'Unobtainium', visual_match: 'weird', evidence: '' },
      { id: 'pyrite', name: 'dup', visual_match: 'weak', evidence: '' },
      { id: 'quartz', name: 'q', visual_match: 'weak', evidence: '' },
    ] });
    expect(r.candidates.map((c) => c.id)).toEqual(['pyrite', 'other']);
    expect(r.candidates[0].name).toBe('Pyrite');
    expect(r.candidates[0].evidence.length).toBe(200);
    expect(r.candidates[1].visual).toBe('weak');
    expect(r.photoQuality).toBe('fair');
  });
  it('ok with no candidates becomes bad_photo', () => {
    expect(parseToolInput({ status: 'ok', candidates: [] }).status).toBe('bad_photo');
  });
});

// All money and limit settings live here. Every value can be overridden with a
// Netlify environment variable without changing code.

export interface Config {
  apiKey: string;
  tokenSecret: string;
  model: string;
  inputPricePerMTok: number; // USD per million input tokens
  outputPricePerMTok: number; // USD per million output tokens
  userMonthlyLimitUsd: number; // the per-user cap
  ipMonthlyLimitUsd: number; // backstop: everyone behind one IP address
  globalMonthlyLimitUsd: number; // backstop: whole app
  newDevicesPerIpPerDay: number;
  maxOutputTokens: number;
  inputTokenReserve: number; // worst-case input tokens per scan (prompt + image)
}

type Env = Record<string, string | undefined>;

const num = (v: string | undefined, d: number) => {
  const n = v == null || v === '' ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
};

export function loadConfig(env: Env): Config {
  return {
    apiKey: env.ANTHROPIC_API_KEY ?? '',
    tokenSecret: env.TOKEN_SECRET ?? '',
    model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    // Claude Sonnet 5.5 list prices. Update if you change ANTHROPIC_MODEL.
    inputPricePerMTok: num(env.INPUT_PRICE_PER_MTOK, 2),
    outputPricePerMTok: num(env.OUTPUT_PRICE_PER_MTOK, 10),
    userMonthlyLimitUsd: num(env.USER_MONTHLY_LIMIT_USD, 1.5),
    ipMonthlyLimitUsd: num(env.IP_MONTHLY_LIMIT_USD, 15),
    globalMonthlyLimitUsd: num(env.GLOBAL_MONTHLY_LIMIT_USD, 100),
    newDevicesPerIpPerDay: num(env.NEW_DEVICES_PER_IP_PER_DAY, 10),
    maxOutputTokens: 1000,
    inputTokenReserve: 5000,
  };
}

export function costUsd(cfg: Config, inputTokens: number, outputTokens: number): number {
  return (inputTokens * cfg.inputPricePerMTok + outputTokens * cfg.outputPricePerMTok) / 1_000_000;
}

/** Most a single scan can cost: what we hold back before calling the model. */
export function maxScanCostUsd(cfg: Config): number {
  return costUsd(cfg, cfg.inputTokenReserve, cfg.maxOutputTokens);
}

export function monthKey(now: Date): string {
  return now.toISOString().slice(0, 7); // YYYY-MM, UTC
}

export function dayKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function nextMonthStart(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
}

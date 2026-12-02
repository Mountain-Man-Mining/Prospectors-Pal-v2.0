import type { Config as NetlifyConfig, Context } from '@netlify/functions';
import { loadConfig } from '../../server/config';
import { handle } from '../../server/handler';
import { netlifyKV } from '../../server/store';

export default async (req: Request, context: Context) => {
  return handle(req, {
    cfg: loadConfig(process.env),
    kv: await netlifyKV(),
    ip: context.ip || 'unknown',
    now: () => new Date(),
  });
};

export const config: NetlifyConfig = { path: '/api/*' };

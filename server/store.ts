// Tiny key-value interface so the spend tracking can run on Netlify Blobs in
// production and an in-memory map in tests.

export interface KV {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
}

export class MemoryKV implements KV {
  data = new Map<string, unknown>();
  async get<T>(key: string) { return (this.data.has(key) ? structuredClone(this.data.get(key)) : null) as T | null; }
  async set<T>(key: string, value: T) { this.data.set(key, structuredClone(value)); }
  async delete(key: string) { this.data.delete(key); }
}

export async function netlifyKV(): Promise<KV> {
  const { getStore } = await import('@netlify/blobs');
  const store = getStore({ name: 'prospectors-pal-usage', consistency: 'strong' });
  return {
    get: async <T,>(key: string) => ((await store.get(key, { type: 'json' })) as T | null) ?? null,
    set: async <T,>(key: string, value: T) => { await store.setJSON(key, value); },
    delete: async (key: string) => { await store.delete(key); },
  };
}

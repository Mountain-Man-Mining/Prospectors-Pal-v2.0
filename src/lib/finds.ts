// Saved finds live in IndexedDB on the device (photos as Blobs, not text),
// so the collection doesn't hit the 5 MB localStorage ceiling.

import { openDB, type IDBPDatabase } from 'idb';
import type { Answers } from '../../shared/engine';
import type { ModelResult } from '../../shared/types';

export interface Find {
  id: string;
  createdAt: number;
  photo: Blob;
  thumb: Blob;
  status: 'pending' | 'done' | 'failed';
  result?: ModelResult;
  answers: Answers;
  error?: string;
}

let dbp: Promise<IDBPDatabase> | null = null;
const memory = new Map<string, Find>(); // fallback if IndexedDB is unavailable
let useMemory = false;

function db() {
  dbp ??= openDB('prospectors-pal', 1, {
    upgrade(d) { d.createObjectStore('finds', { keyPath: 'id' }).createIndex('createdAt', 'createdAt'); },
  }).catch((e) => { useMemory = true; throw e; });
  return dbp;
}

export function storageIsTemporary() { return useMemory; }

export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export async function saveFind(f: Find): Promise<void> {
  if (!useMemory) {
    try { await (await db()).put('finds', f); return; } catch { useMemory = true; }
  }
  memory.set(f.id, f);
}

export async function getFind(id: string): Promise<Find | undefined> {
  if (!useMemory) { try { return await (await db()).get('finds', id); } catch { useMemory = true; } }
  return memory.get(id);
}

export async function listFinds(): Promise<Find[]> {
  if (!useMemory) {
    try { return (await (await db()).getAllFromIndex('finds', 'createdAt')).reverse(); } catch { useMemory = true; }
  }
  return [...memory.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteFind(id: string): Promise<void> {
  if (!useMemory) { try { await (await db()).delete('finds', id); return; } catch { useMemory = true; } }
  memory.delete(id);
}

// Ask the browser not to evict saved finds when the phone is low on space.
export function requestPersistence() {
  navigator.storage?.persist?.().catch(() => undefined);
}

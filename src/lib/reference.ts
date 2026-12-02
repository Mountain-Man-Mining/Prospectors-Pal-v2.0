// Fetches a typical-specimen photo from Wikipedia for side-by-side comparison.
// The page title comes from our own reference list, never from the model.

const cache = new Map<string, string | null>();

export async function referenceImage(wikiTitle: string): Promise<string | null> {
  if (cache.has(wikiTitle)) return cache.get(wikiTitle)!;
  try {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle.replace(/ /g, '_'))}`);
    const body = res.ok ? await res.json() : null;
    const src: unknown = body?.thumbnail?.source;
    const url = typeof src === 'string' && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(src) ? src : null;
    cache.set(wikiTitle, url);
    return url;
  } catch {
    return null; // offline: just skip the comparison photo
  }
}

export const wikiLink = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

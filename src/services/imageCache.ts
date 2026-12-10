import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useState } from 'react';

/**
 * Keeps photos and avatars on the phone after the first download, so chats, lists and the
 * viewer show them instantly and work offline. The OS may clear this folder when space runs low.
 */
const folder = new Directory(Paths.cache, 'images');
const known = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();
const listeners = new Map<string, Set<(uri: string) => void>>();

/** Most downloads at once, so opening a long chat never floods the connection. */
const MAX_PARALLEL = 4;
let running = 0;
const queue: (() => void)[] = [];

function hash(text: string): string {
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = (a * 33) ^ code;
    b = (b * 33) ^ code;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const cacheable = (url: string) => url.startsWith('http://') || url.startsWith('https://');

function fileFor(url: string): File {
  const clean = url.split('?')[0] ?? url;
  const match = /\.(jpe?g|png|webp|gif|heic)$/i.exec(clean);
  return new File(folder, `${hash(url)}.${match ? match[1]!.toLowerCase() : 'img'}`);
}

/** The local copy if it is already on the phone (checked without waiting). */
export function cachedUri(url: string): string | null {
  const hit = known.get(url);
  if (hit) return hit;
  if (!cacheable(url)) return null;
  try {
    const file = fileFor(url);
    if (file.exists && file.size > 0) {
      known.set(url, file.uri);
      return file.uri;
    }
  } catch {
    // Unreadable cache: fall back to the network.
  }
  return null;
}

function runQueued<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      running += 1;
      task()
        .then(resolve, reject)
        .finally(() => {
          running -= 1;
          queue.shift()?.();
        });
    };
    if (running < MAX_PARALLEL) start();
    else queue.push(start);
  });
}

/** Downloads `url` into the cache once; later calls share the same download. */
export function prefetchImage(url: string | null | undefined): Promise<string | null> {
  if (!url || !cacheable(url)) return Promise.resolve(null);
  const ready = cachedUri(url);
  if (ready) return Promise.resolve(ready);
  const pending = inFlight.get(url);
  if (pending) return pending;
  const job = runQueued(async () => {
    try {
      if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
      const target = fileFor(url);
      const saved = await File.downloadFileAsync(url, target, { idempotent: true });
      known.set(url, saved.uri);
      listeners.get(url)?.forEach((notify) => notify(saved.uri));
      return saved.uri;
    } catch {
      return null; // Offline or gone: the remote address still works where it can.
    } finally {
      inFlight.delete(url);
    }
  });
  inFlight.set(url, job);
  return job;
}

/**
 * The address to show for an image: the phone's copy when there is one, otherwise the remote
 * address (shown straight away) while a copy is saved for next time.
 */
export function useCachedUri(url: string | null | undefined): string | null {
  const [uri, setUri] = useState<string | null>(() => (url ? (cachedUri(url) ?? url) : null));

  useEffect(() => {
    if (!url) {
      setUri(null);
      return undefined;
    }
    const local = cachedUri(url);
    setUri(local ?? url);
    if (local || !cacheable(url)) return undefined;
    const set = listeners.get(url) ?? new Set();
    const notify = (saved: string) => setUri(saved);
    set.add(notify);
    listeners.set(url, set);
    void prefetchImage(url);
    return () => {
      set.delete(notify);
      if (set.size === 0) listeners.delete(url);
    };
  }, [url]);

  return uri;
}

/** Frees the space (Settings → storage). */
export function clearImageCache(options: { memoryOnly?: boolean } = {}): void {
  // Files may have been removed one by one: forget what we knew so they are fetched again.
  known.clear();
  if (options.memoryOnly) return;
  try {
    if (folder.exists) folder.delete();
  } catch {
    // Nothing to clear.
  }
}

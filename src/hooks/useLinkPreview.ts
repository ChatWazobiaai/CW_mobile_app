import { useEffect, useState } from 'react';

import { api } from '@/services/api';
import type { LinkPreview } from '@/types/shared';

const cache = new Map<string, LinkPreview>();
const pending = new Map<string, Promise<LinkPreview | null>>();

function load(url: string): Promise<LinkPreview | null> {
  const known = pending.get(url);
  if (known) return known;
  const job = api
    .getLinkPreview(url)
    .then((preview) => {
      cache.set(url, preview);
      return preview;
    })
    .catch(() => null)
    .finally(() => pending.delete(url));
  pending.set(url, job);
  return job;
}

/** OpenGraph card details for a link, fetched once per app session. */
export function useLinkPreview(url: string | null): LinkPreview | null {
  const [preview, setPreview] = useState<LinkPreview | null>(() => (url ? (cache.get(url) ?? null) : null));
  useEffect(() => {
    if (!url) {
      setPreview(null);
      return undefined;
    }
    const hit = cache.get(url);
    if (hit) {
      setPreview(hit);
      return undefined;
    }
    let alive = true;
    void load(url).then((result) => {
      if (alive) setPreview(result);
    });
    return () => {
      alive = false;
    };
  }, [url]);
  return preview;
}

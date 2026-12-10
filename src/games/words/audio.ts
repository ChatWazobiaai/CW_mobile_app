import { api } from '@/services/api';
import { togglePlayback } from '@/services/audioPlayback';

import type { WordItem } from './data';

const urls = new Map<string, Promise<string>>();

/** The spoken audio for a word, fetched once per session (the server caches it for everyone). */
export function wordAudioUrl(item: Pick<WordItem, 'language' | 'text'>): Promise<string> {
  const key = `${item.language}\n${item.text}`;
  let pending = urls.get(key);
  if (!pending) {
    pending = api.gameSpeech(item.language, item.text);
    // A failure is not remembered, so the next tap tries again.
    pending.catch(() => urls.delete(key));
    urls.set(key, pending);
  }
  return pending;
}

/** Plays a word (or pauses it if it is playing). Playback key: `word:<item key>`. */
export async function playWord(item: Pick<WordItem, 'key' | 'language' | 'text'>): Promise<void> {
  const url = await wordAudioUrl(item);
  await togglePlayback(`word:${item.key}`, url);
}

/** Starts fetching audio ahead of time so the first tap plays at once. */
export function prefetchWords(items: Pick<WordItem, 'language' | 'text'>[]): void {
  for (const item of items) wordAudioUrl(item).catch(() => undefined);
}

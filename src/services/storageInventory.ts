import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

import { clearImageCache } from './imageCache';

export type StorageCategory = 'cache' | 'media' | 'contacts' | 'data';

export interface StorageItem {
  id: string;
  category: StorageCategory;
  /** Translation key and values for the item's name. */
  labelKey: string;
  labelValues?: Record<string, string | number>;
  /** File name or storage key, shown small under the label. */
  detail: string;
  size: number;
  modifiedAt: number | null;
  /** Local file address for a thumbnail, when the item is a picture. */
  previewUri: string | null;
  /** False for what keeps you signed in: shown for honesty, never deleted. */
  deletable: boolean;
  /** Included by "Clear all". Settings and game progress are only removed one by one. */
  bulk: boolean;
  remove: () => Promise<void>;
}

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|heic|img)$/i;
const VIDEO_EXT = /\.(mp4|mov|m4v|webm)$/i;
const AUDIO_EXT = /\.(m4a|aac|mp3|wav|caf|ogg)$/i;

/** Saved settings and what they are for. Keys missing here show as "other app data". */
const KNOWN_KEYS: Record<string, { labelKey: string; deletable: boolean; bulk: boolean }> = {
  'cw.accessToken': { labelKey: 'storage.item.signIn', deletable: false, bulk: false },
  'cw.refreshToken': { labelKey: 'storage.item.signIn', deletable: false, bulk: false },
  'cw.user': { labelKey: 'storage.item.profile', deletable: false, bulk: false },
  'cw.language': { labelKey: 'storage.item.language', deletable: true, bulk: false },
  'cw.preferences': { labelKey: 'storage.item.preferences', deletable: true, bulk: false },
  'games.progress.v1': { labelKey: 'storage.item.gameProgress', deletable: true, bulk: false },
  'auntySabi.replyLanguage': { labelKey: 'storage.item.assistantLanguage', deletable: true, bulk: false },
};

function categoryOfFile(folder: string, name: string): { category: StorageCategory; labelKey: string } {
  if (folder === 'images') return { category: 'cache', labelKey: 'storage.item.cachedPhoto' };
  if (folder === 'studio') return { category: 'media', labelKey: 'storage.item.studioFile' };
  if (VIDEO_EXT.test(name)) return { category: 'media', labelKey: 'storage.item.video' };
  if (AUDIO_EXT.test(name)) return { category: 'media', labelKey: 'storage.item.recording' };
  if (IMAGE_EXT.test(name)) return { category: 'media', labelKey: 'storage.item.photo' };
  return { category: 'cache', labelKey: 'storage.item.tempFile' };
}

function info(file: File): { size: number; modifiedAt: number | null } {
  try {
    const details = file.info();
    return { size: details.size ?? file.size ?? 0, modifiedAt: details.modificationTime ?? null };
  } catch {
    return { size: 0, modifiedAt: null };
  }
}

/** Every file under the app's cache folder, with its top-level folder name. */
function walk(directory: Directory, top: string, out: { file: File; top: string }[], depth = 0): void {
  if (depth > 6) return;
  let entries: (Directory | File)[] = [];
  try {
    entries = directory.list();
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry instanceof Directory) walk(entry, depth === 0 ? entry.name : top, out, depth + 1);
    else out.push({ file: entry, top });
  }
}

const byteLength = (text: string) => {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code >= 0xd800 && code <= 0xdbff ? 2 : 3;
  }
  return bytes;
};

export interface ContactsSnapshot {
  count: number;
  bytes: number;
  clear: () => void;
}

/** Lists what the app keeps on this phone. */
export async function scanStorage(contacts: ContactsSnapshot): Promise<StorageItem[]> {
  const items: StorageItem[] = [];

  const files: { file: File; top: string }[] = [];
  walk(Paths.cache, '', files);
  for (const { file, top } of files) {
    const { size, modifiedAt } = info(file);
    if (size <= 0) continue;
    const { category, labelKey } = categoryOfFile(top, file.name);
    items.push({
      id: `file:${file.uri}`,
      category,
      labelKey,
      detail: file.name,
      size,
      modifiedAt,
      previewUri: IMAGE_EXT.test(file.name) && file.name.toLowerCase() !== 'img' ? file.uri : null,
      deletable: true,
      bulk: true,
      remove: async () => {
        if (file.exists) file.delete();
        if (top === 'images') clearImageCache({ memoryOnly: true });
      },
    });
  }

  if (contacts.count > 0) {
    items.push({
      id: 'contacts:synced',
      category: 'contacts',
      labelKey: 'storage.item.contacts',
      labelValues: { count: contacts.count },
      detail: 'contacts',
      size: contacts.bytes,
      modifiedAt: null,
      previewUri: null,
      deletable: true,
      bulk: true,
      remove: async () => contacts.clear(),
    });
  }

  const keys = await AsyncStorage.getAllKeys();
  const pairs = await AsyncStorage.multiGet(keys);
  for (const [key, value] of pairs) {
    if (value === null) continue;
    const known = KNOWN_KEYS[key] ?? { labelKey: 'storage.item.otherData', deletable: true, bulk: false };
    items.push({
      id: `key:${key}`,
      category: 'data',
      labelKey: known.labelKey,
      detail: key,
      size: byteLength(key) + byteLength(value),
      modifiedAt: null,
      previewUri: null,
      deletable: known.deletable,
      bulk: known.bulk,
      remove: () => AsyncStorage.removeItem(key),
    });
  }

  return items;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

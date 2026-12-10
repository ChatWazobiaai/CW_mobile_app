import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Message } from '@/types/shared';

/**
 * The newest messages of each chat, kept on the phone with their translations, so a chat opens
 * at once (already translated) and only what is new is fetched and translated.
 */
const PREFIX = 'msgcache:v1:';
/** Enough to fill the screen a few times; older messages load from the server on scroll. */
const KEEP = 80;

interface Entry {
  messages: Message[];
  /** Languages the person picked for single messages, by messageId. */
  overrides: Record<string, string>;
}

const keyOf = (userId: string, messagesArrayID: string) => `${PREFIX}${userId}:${messagesArrayID}`;

export async function loadCachedMessages(userId: string, messagesArrayID: string): Promise<Entry | null> {
  try {
    const raw = await AsyncStorage.getItem(keyOf(userId, messagesArrayID));
    if (!raw) return null;
    const entry = JSON.parse(raw) as Entry;
    return Array.isArray(entry.messages) ? { messages: entry.messages, overrides: entry.overrides ?? {} } : null;
  } catch {
    return null; // A damaged cache only means the chat loads from the server.
  }
}

export async function saveCachedMessages(userId: string, messagesArrayID: string, messages: Message[], overrides: Record<string, string>): Promise<void> {
  // Unsent messages live in the outbox, not here.
  const kept = messages.filter((message) => message.status !== 'pending').slice(-KEEP);
  const ids = new Set(kept.map((message) => message.messageId));
  const keptOverrides = Object.fromEntries(Object.entries(overrides).filter(([id]) => ids.has(id)));
  try {
    await AsyncStorage.setItem(keyOf(userId, messagesArrayID), JSON.stringify({ messages: kept, overrides: keptOverrides }));
  } catch {
    // Storage full or unavailable: the chat still works, it just loads from the server next time.
  }
}

/** Removes every saved chat; called on sign-out so the next account never sees them. */
export async function clearMessageCache(): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch {
    // Nothing more to do.
  }
}

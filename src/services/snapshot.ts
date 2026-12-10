import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CallRecord, ContactEntry, Conversation } from '@/types/shared';

/**
 * The chats list, contacts and call history, saved on the phone per account, so these screens
 * show at once at launch while the server copy loads in the background.
 */
const PREFIX = 'snapshot:v1:';

export interface Snapshot {
  conversations: Conversation[];
  contacts: ContactEntry[];
  calls: CallRecord[];
}

export async function loadSnapshot(userId: string): Promise<Snapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + userId);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Snapshot>;
    return { conversations: data.conversations ?? [], contacts: data.contacts ?? [], calls: data.calls ?? [] };
  } catch {
    return null;
  }
}

export async function saveSnapshot(userId: string, snapshot: Snapshot): Promise<void> {
  try {
    // Typing and online states go stale, so only the lists themselves are kept; calls are capped.
    await AsyncStorage.setItem(PREFIX + userId, JSON.stringify({ ...snapshot, calls: snapshot.calls.slice(0, 100) }));
  } catch {
    // Nothing to do: the screens load from the server next time.
  }
}

export async function clearSnapshots(): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch {
    // Nothing more to do.
  }
}

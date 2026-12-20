import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Outgoing } from '@/store/slices/messagesSlice';
import type { Message } from '@/types/shared';

/**
 * Messages written but not yet sent (no internet, or the app closed first), kept on the phone per
 * account so they survive a restart and go out once the connection is back.
 */
const PREFIX = 'outbox:v1:';

export interface SavedOutgoing {
  message: Message;
  outgoing: Outgoing;
  failed: boolean;
}

export async function loadOutbox(userId: string): Promise<SavedOutgoing[]> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + userId);
    if (!raw) return [];
    const list = JSON.parse(raw) as SavedOutgoing[];
    return Array.isArray(list) ? list.filter((entry) => entry?.message?.messageId && entry.outgoing?.payload) : [];
  } catch {
    return [];
  }
}

export async function saveOutbox(userId: string, list: SavedOutgoing[]): Promise<void> {
  try {
    if (list.length === 0) await AsyncStorage.removeItem(PREFIX + userId);
    else await AsyncStorage.setItem(PREFIX + userId, JSON.stringify(list));
  } catch {
    // Storage full or unavailable: unsent messages still send while the app stays open.
  }
}

export async function clearOutboxes(): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch {
    // Nothing more to do.
  }
}

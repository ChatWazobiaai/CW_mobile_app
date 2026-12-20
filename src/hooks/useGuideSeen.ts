import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const KEY = 'guide.seen';
let seen: boolean | null = null;
const listeners = new Set<() => void>();

void AsyncStorage.getItem(KEY)
  .then((value) => {
    seen = value === '1';
    listeners.forEach((listener) => listener());
  })
  .catch(() => undefined);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the feature guide was watched to the end: null while it is still being read from storage. */
export function useGuideSeen(): boolean | null {
  return useSyncExternalStore(subscribe, () => seen);
}

export function markGuideSeen(): void {
  if (seen) return;
  seen = true;
  listeners.forEach((listener) => listener());
  void AsyncStorage.setItem(KEY, '1').catch(() => undefined);
}

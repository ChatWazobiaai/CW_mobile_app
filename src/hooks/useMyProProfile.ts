import { useEffect, useSyncExternalStore } from 'react';

import { api } from '@/services/api';
import type { PublicProProfile } from '@/types/shared';

/** My professional profile, shared by every screen so a save shows everywhere at once. */
type State = { profile: PublicProProfile | null; loaded: boolean };
let state: State = { profile: null, loaded: false };
const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;

function set(next: State) {
  state = next;
  for (const listener of listeners) listener();
}

export function setMyProProfile(profile: PublicProProfile | null): void {
  set({ profile, loaded: true });
}

export function reloadMyProProfile(): Promise<void> {
  loading ??= api
    .getMyProProfile()
    .then((profile) => setMyProProfile(profile))
    .catch(() => undefined)
    .finally(() => {
      loading = null;
    });
  return loading;
}

export function useMyProProfile(): State {
  const snapshot = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
  useEffect(() => {
    if (!state.loaded) void reloadMyProProfile();
  }, []);
  return snapshot;
}

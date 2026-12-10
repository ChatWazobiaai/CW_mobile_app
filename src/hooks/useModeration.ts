import { useEffect, useSyncExternalStore } from 'react';

import { api } from '@/services/api';
import { getSocket } from '@/services/socket';
import type { AccountWarning, ConversationPeer } from '@/types/shared';

/** People I blocked and my warnings, shared by every screen that shows them. */
interface State {
  blocked: ConversationPeer[];
  blockedLoaded: boolean;
  warnings: AccountWarning[];
}
let state: State = { blocked: [], blockedLoaded: false, warnings: [] };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export async function reloadBlocked(): Promise<void> {
  set({ blocked: await api.getBlocked(), blockedLoaded: true });
}

export async function blockUser(peer: ConversationPeer): Promise<void> {
  await api.block(peer._id);
  set({ blocked: [peer, ...state.blocked.filter((entry) => entry._id !== peer._id)] });
}

export async function unblockUser(userId: string): Promise<void> {
  await api.unblock(userId);
  set({ blocked: state.blocked.filter((entry) => entry._id !== userId) });
}

export async function reloadWarnings(): Promise<void> {
  set({ warnings: await api.getWarnings() });
}

export async function markWarningsRead(): Promise<void> {
  if (!state.warnings.some((warning) => !warning.read)) return;
  await api.markWarningsRead();
  set({ warnings: state.warnings.map((warning) => ({ ...warning, read: true })) });
}

/** Adds a warning that just arrived live. */
export function warningArrived(warning: AccountWarning): void {
  set({ warnings: [warning, ...state.warnings.filter((entry) => entry._id !== warning._id)] });
}

export function useBlocked() {
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (!state.blockedLoaded) void reloadBlocked().catch(() => undefined);
  }, []);
  return {
    blocked: current.blocked,
    isBlocked: (userId: string) => current.blocked.some((entry) => entry._id === userId),
  };
}

export function useWarnings() {
  const current = useSyncExternalStore(subscribe, () => state);
  return { warnings: current.warnings, unread: current.warnings.filter((warning) => !warning.read).length };
}

/** Keeps warnings current: loads them on connect and adds new ones as they arrive. */
export function useWarningFeed(onNew: (warning: AccountWarning) => void, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return undefined;
    const socket = getSocket();
    const load = () => void reloadWarnings().catch(() => undefined);
    const arrive = (warning: AccountWarning) => {
      warningArrived(warning);
      onNew(warning);
    };
    socket.on('connect', load);
    socket.on('warning:new', arrive);
    if (socket.connected) load();
    return () => {
      socket.off('connect', load);
      socket.off('warning:new', arrive);
    };
  }, [enabled, onNew]);
}

import { useEffect, useSyncExternalStore } from 'react';

import { getSocket, withAck } from '@/services/socket';
import type { AyoMatch } from '@/types/shared';

/**
 * The online Ayo game this device is in. The server referees; this module keeps its latest word
 * so the lobby and the board read the same thing.
 */

let current: AyoMatch | null = null;
const listeners = new Set<() => void>();
let attached = false;

function set(match: AyoMatch | null): void {
  current = match;
  listeners.forEach((listener) => listener());
}

function attach(): void {
  if (attached) return;
  attached = true;
  getSocket().on('ayo:match', (match) => set(match));
}

export function useAyoMatch(): AyoMatch | null {
  useEffect(attach, []);
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

export const ayoOnline = {
  async quick(): Promise<AyoMatch> {
    attach();
    const match = await withAck<AyoMatch>((ack) => getSocket().emit('ayo:quick', {}, ack));
    set(match);
    return match;
  },
  async create(): Promise<AyoMatch> {
    attach();
    const match = await withAck<AyoMatch>((ack) => getSocket().emit('ayo:create', {}, ack));
    set(match);
    return match;
  },
  async join(code: string): Promise<AyoMatch> {
    attach();
    const match = await withAck<AyoMatch>((ack) => getSocket().emit('ayo:join', { code }, ack));
    set(match);
    return match;
  },
  async move(matchId: string, pit: number): Promise<AyoMatch> {
    const match = await withAck<AyoMatch>((ack) => getSocket().emit('ayo:move', { matchId, pit }, ack));
    set(match);
    return match;
  },
  async leave(matchId: string): Promise<void> {
    await withAck<undefined>((ack) => getSocket().emit('ayo:leave', { matchId }, ack));
  },
  /** Asks the server for the game in progress, e.g. when the board screen opens. */
  async refresh(): Promise<AyoMatch | null> {
    attach();
    const match = await withAck<AyoMatch | null>((ack) => getSocket().emit('ayo:current', {}, ack));
    if (match) set(match);
    return match;
  },
  forget(): void {
    set(null);
  },
};

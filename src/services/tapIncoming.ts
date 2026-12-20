import type { TapRequest } from '@/types/shared';

/** A TapConnect request that arrived outside the TapConnect screen, waiting for it to open. */
let waiting: TapRequest | null = null;

export function setWaitingTap(request: TapRequest | null): void {
  waiting = request;
}

/** The waiting request, once: the TapConnect screen starts on it. */
export function takeWaitingTap(): TapRequest | null {
  const request = waiting;
  waiting = null;
  return request;
}

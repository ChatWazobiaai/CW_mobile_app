import { useRef } from 'react';

/** A second tap this soon after the first is a double tap, and is ignored. */
const TAP_GAP_MS = 600;

/** Wraps a press handler so a quick double tap runs it once. */
export function useSingleTap<T extends unknown[]>(handler: ((...args: T) => void) | undefined) {
  const lastTap = useRef(0);
  return (...args: T) => {
    const now = Date.now();
    if (now - lastTap.current < TAP_GAP_MS) return;
    lastTap.current = now;
    handler?.(...args);
  };
}

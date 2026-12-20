import { useRouter as useExpoRouter } from 'expo-router';
import { useMemo } from 'react';

/**
 * The same move again within this long is a double tap, and is dropped. Long enough to cover a
 * slow Android screen opening, when a second tap can land before the new screen covers the button.
 */
const SAME_MOVE_MS = 1500;
/** Any two moves this close together: the second is dropped too. */
const ANY_MOVE_MS = 700;

let last: { key: string; at: number } | null = null;
/** Moves made together in one go (close all, then open home) are one action, not a double tap. */
let chaining = false;

/** True when this navigation should go ahead; a quick repeat (double tap) returns false. */
export function allowNavigation(key: string): boolean {
  if (chaining) return true;
  const now = Date.now();
  if (last && (now - last.at < ANY_MOVE_MS || (last.key === key && now - last.at < SAME_MOVE_MS))) return false;
  last = { key, at: now };
  chaining = true;
  setTimeout(() => {
    chaining = false;
  }, 0);
  return true;
}

const keyOf = (action: string, args: unknown[]) => {
  try {
    return `${action}:${JSON.stringify(args[0] ?? '')}`;
  } catch {
    return action;
  }
};

type ExpoRouter = ReturnType<typeof useExpoRouter>;
const GUARDED = ['push', 'navigate', 'replace', 'back', 'dismiss', 'dismissAll', 'dismissTo'] as const;

/**
 * expo-router's router, but a double tap can't open a screen twice or go back two screens:
 * a repeat of the same move, or any move right after another, is ignored.
 */
export function useRouter(): ExpoRouter {
  const router = useExpoRouter();
  return useMemo(() => {
    const guarded = { ...router };
    for (const action of GUARDED) {
      const original = router[action] as (...args: unknown[]) => unknown;
      if (typeof original !== 'function') continue;
      (guarded as Record<string, unknown>)[action] = (...args: unknown[]) => {
        if (allowNavigation(keyOf(action, args))) return original.apply(router, args);
        return undefined;
      };
    }
    return guarded;
  }, [router]);
}

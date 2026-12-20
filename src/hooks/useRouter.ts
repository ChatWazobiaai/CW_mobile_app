import { usePathname, useRouter as useExpoRouter } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';

/**
 * The same move again within this long is a double tap, and is dropped. Long enough to cover a
 * slow Android screen opening, when a second tap can land before the new screen covers the button.
 */
const SAME_MOVE_MS = 1500;
/** Any two moves this close together: the second is dropped too. */
const ANY_MOVE_MS = 700;

/** Until the screen a move opens has actually appeared, the same move stays blocked, up to this long. */
const IN_FLIGHT_MS = 3000;

let last: { key: string; at: number; settled: boolean } | null = null;
/** Moves made together in one go (close all, then open home) are one action, not a double tap. */
let chaining = false;

/** True when this navigation should go ahead; a quick repeat (double tap) returns false. */
export function allowNavigation(key: string): boolean {
  if (chaining) return true;
  const now = Date.now();
  if (last) {
    const since = now - last.at;
    const sameWait = last.settled ? SAME_MOVE_MS : IN_FLIGHT_MS;
    if (since < ANY_MOVE_MS || (last.key === key && since < sameWait)) return false;
  }
  last = { key, at: now, settled: false };
  chaining = true;
  setTimeout(() => {
    chaining = false;
  }, 0);
  return true;
}

/** Called once the screen has changed: the move that caused it has landed. */
export function markNavigationSettled(): void {
  if (last) last.settled = true;
}

/** "/(tabs)/settings?x=1" → "/settings": route groups and the query don't change which screen it is. */
export function normalizePath(path: string): string {
  const bare = path.split('?')[0]!.replace(/\/\([^/]+\)/g, '');
  const trimmed = bare.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/** True when a push would open the screen that is already showing. */
export function isCurrentScreen(target: unknown, pathname: string): boolean {
  if (typeof target !== 'string' || target.includes('[')) return false;
  if (target.includes('?')) return false;
  return normalizePath(target) === normalizePath(pathname);
}

/** Mount once near the root: marks each move as landed when the screen changes. */
export function useNavigationSettled(): void {
  const pathname = usePathname();
  useEffect(() => {
    markNavigationSettled();
  }, [pathname]);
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
 * a repeat of the same move before its screen has opened (or soon after), any move right after
 * another, and a push to the screen already showing are all ignored.
 */
export function useRouter(): ExpoRouter {
  const router = useExpoRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  return useMemo(() => {
    const guarded = { ...router };
    for (const action of GUARDED) {
      const original = router[action] as (...args: unknown[]) => unknown;
      if (typeof original !== 'function') continue;
      (guarded as Record<string, unknown>)[action] = (...args: unknown[]) => {
        // Opening the screen you're already on would stack a copy of it.
        if ((action === 'push' || action === 'navigate') && isCurrentScreen(args[0], pathRef.current)) return undefined;
        if (allowNavigation(keyOf(action, args))) return original.apply(router, args);
        return undefined;
      };
    }
    return guarded;
  }, [router]);
}

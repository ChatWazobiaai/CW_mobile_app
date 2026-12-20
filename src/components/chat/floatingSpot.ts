import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Where a floating button rests, kept on the phone so it sits in the same place in every chat.
 * `fx`/`fy` run 0..1 from the bottom-right corner to the far edge, so the spot fits any screen
 * size, and the keyboard opening never loses it. `tucked` hides it into a side, leaving a line.
 */
export interface FloatingSpot {
  fx: number;
  fy: number;
  tucked: 'left' | 'right' | null;
}

const PREFIX = 'floatingSpot:v1:';
const memory = new Map<string, FloatingSpot>();
const loading = new Map<string, Promise<FloatingSpot | null>>();

const valid = (spot: Partial<FloatingSpot> | null | undefined): spot is FloatingSpot =>
  !!spot && typeof spot.fx === 'number' && typeof spot.fy === 'number';

/** The spot already known in memory, for an instant first draw. */
export function knownSpot(key: string): FloatingSpot | null {
  return memory.get(key) ?? null;
}

export function loadSpot(key: string): Promise<FloatingSpot | null> {
  const known = memory.get(key);
  if (known) return Promise.resolve(known);
  let pending = loading.get(key);
  if (!pending) {
    pending = AsyncStorage.getItem(PREFIX + key)
      .then((raw) => {
        const spot = raw ? (JSON.parse(raw) as Partial<FloatingSpot>) : null;
        if (!valid(spot)) return null;
        const clean = { fx: Math.min(1, Math.max(0, spot.fx)), fy: Math.min(1, Math.max(0, spot.fy)), tucked: spot.tucked === 'left' || spot.tucked === 'right' ? spot.tucked : null };
        if (!memory.has(key)) memory.set(key, clean);
        return memory.get(key) ?? clean;
      })
      .catch(() => null);
    loading.set(key, pending);
  }
  return pending;
}

export function saveSpot(key: string, spot: FloatingSpot): void {
  memory.set(key, spot);
  void AsyncStorage.setItem(PREFIX + key, JSON.stringify(spot)).catch(() => undefined);
}

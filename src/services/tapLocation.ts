import * as Location from 'expo-location';

import type { TapSpot } from '@/types/shared';

/**
 * Where this phone is, for TapConnect's 50 m match. With `ask`, the permission prompt shows if it
 * hasn't been answered; without it, nothing is asked and null comes back unless already allowed.
 */
export async function currentSpot(ask: boolean): Promise<TapSpot | null> {
  try {
    const permission = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const position =
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null)) ??
      (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }));
    if (!position) return null;
    return { lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy ?? 100 };
  } catch {
    return null;
  }
}

/** Whether location is allowed, without asking. */
export async function locationAllowed(): Promise<boolean> {
  try {
    return (await Location.getForegroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

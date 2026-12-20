import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { SabiPersona } from '@/services/api';

const PERSONA_KEY = 'auntySabi.persona';

/** Which Sabi you talk to, shared by the tab bar and the assistant screen, and kept across launches. */
let persona: SabiPersona = 'aunty';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

void AsyncStorage.getItem(PERSONA_KEY).then((stored) => {
  const saved: SabiPersona = stored === 'uncle' ? 'uncle' : 'aunty';
  if (saved !== persona) {
    persona = saved;
    notify();
  }
});

export function setSabiPersona(next: SabiPersona): void {
  if (next === persona) return;
  persona = next;
  notify();
  void AsyncStorage.setItem(PERSONA_KEY, next);
}

export function toggleSabiPersona(): SabiPersona {
  setSabiPersona(persona === 'aunty' ? 'uncle' : 'aunty');
  return persona;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useSabiPersona(): SabiPersona {
  return useSyncExternalStore(subscribe, () => persona);
}

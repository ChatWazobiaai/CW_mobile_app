import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** Languages the person starred, and how often they picked each one, kept on this phone. */
export interface LanguageChoices {
  favourites: string[];
  uses: Record<string, number>;
  /** The person has swiped a language open once, so the swipe hint is no longer shown. */
  swiped: boolean;
}

const KEY = 'languages.choices';
const EMPTY: LanguageChoices = { favourites: [], uses: {}, swiped: false };
let choices: LanguageChoices = EMPTY;
const listeners = new Set<() => void>();

const publish = (next: LanguageChoices) => {
  choices = next;
  listeners.forEach((listener) => listener());
  void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
};

void AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<LanguageChoices>;
    choices = {
      favourites: Array.isArray(parsed.favourites) ? parsed.favourites.filter((code) => typeof code === 'string') : [],
      uses: parsed.uses && typeof parsed.uses === 'object' ? parsed.uses : {},
      swiped: parsed.swiped === true,
    };
    listeners.forEach((listener) => listener());
  })
  .catch(() => undefined);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLanguageChoices(): LanguageChoices {
  return useSyncExternalStore(subscribe, () => choices);
}

export function toggleFavouriteLanguage(code: string): void {
  const has = choices.favourites.includes(code);
  publish({ ...choices, favourites: has ? choices.favourites.filter((each) => each !== code) : [...choices.favourites, code] });
}

/** Counts a pick, so the languages used most rise to the top. */
export function recordLanguageUse(code: string): void {
  publish({ ...choices, uses: { ...choices.uses, [code]: (choices.uses[code] ?? 0) + 1 } });
}

export function markLanguageSwiped(): void {
  if (!choices.swiped) publish({ ...choices, swiped: true });
}

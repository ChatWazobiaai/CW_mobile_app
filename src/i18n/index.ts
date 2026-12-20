import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { AppLanguage, ErrorCode } from '@/types/shared';

import { de } from './locales/de';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { ha } from './locales/ha';
import { ig } from './locales/ig';
import { pcm } from './locales/pcm';
import { yo } from './locales/yo';

export const APP_LANGUAGES: readonly AppLanguage[] = ['en', 'yo', 'ig', 'ha', 'pcm', 'fr', 'es', 'de'];

/** Each interface language written in itself. */
export const NATIVE_LANGUAGE_NAMES: Record<AppLanguage, string> = {
  en: 'English',
  fr: 'Français',
  es: 'Español',
  de: 'Deutsch',
  yo: 'Yorùbá',
  ig: 'Igbo',
  ha: 'Hausa',
  pcm: 'Naijá (Pidgin)',
};

/** A built-in language's own name, or null for an extra language. */
export function builtInLanguageName(code: string): string | null {
  return isAppLanguage(code) ? NATIVE_LANGUAGE_NAMES[code] : null;
}

const STORAGE_KEY = 'cw.language';

/** Built in, or one of the extra languages whose texts are downloaded from the server. */
const EXTRA_PREFIX = 'cw.ui.';

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (APP_LANGUAGES as readonly string[]).includes(value);
}

function deviceLanguage(): AppLanguage {
  for (const locale of getLocales()) {
    if (isAppLanguage(locale.languageCode)) return locale.languageCode;
  }
  return 'en';
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
    es: { translation: es },
    de: { translation: de },
    yo: { translation: yo },
    ig: { translation: ig },
    ha: { translation: ha },
    pcm: { translation: pcm },
  },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** Turns { "a.b": "x" } into { a: { b: "x" } }, the shape i18next reads. */
function nest(flat: Record<string, string>): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  for (const [path, text] of Object.entries(flat)) {
    const parts = path.split('.');
    let node = root;
    parts.slice(0, -1).forEach((part) => {
      if (typeof node[part] !== 'object' || node[part] === null) node[part] = {};
      node = node[part] as Record<string, unknown>;
    });
    node[parts[parts.length - 1] ?? path] = text;
  }
  return root;
}

interface ExtraBundle {
  version: string;
  strings: Record<string, string>;
}

/** Makes a downloaded language usable by the app (kept on the phone for next time). */
async function useExtra(code: string, bundle: ExtraBundle): Promise<void> {
  i18n.addResourceBundle(code, 'translation', nest(bundle.strings), true, true);
  await AsyncStorage.setItem(EXTRA_PREFIX + code, JSON.stringify(bundle));
}

async function storedExtra(code: string): Promise<ExtraBundle | null> {
  const raw = await AsyncStorage.getItem(EXTRA_PREFIX + code);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ExtraBundle;
  } catch {
    return null;
  }
}

/**
 * Gets an extra language's texts from the server, which translates them the first time anyone
 * asks (that takes a minute or two); `fetchOnce` asks the server, and is called again while it works.
 */
export async function loadExtraLanguage(
  code: string,
  fetchOnce: (code: string) => Promise<{ status: 'pending' | 'ready' | 'failed'; version: string; strings?: Record<string, string> }>,
  onWaiting?: () => void,
): Promise<boolean> {
  const stored = await storedExtra(code);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const answer = await fetchOnce(code).catch(() => null);
    if (answer?.status === 'ready' && answer.strings) {
      await useExtra(code, { version: answer.version, strings: answer.strings });
      return true;
    }
    // Offline or failed, but there is an older copy on the phone: use that.
    if (!answer || answer.status === 'failed') {
      if (stored) {
        await useExtra(code, stored);
        return true;
      }
      return false;
    }
    onWaiting?.();
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  return false;
}

/** Applies the language the user picked on this device last time. */
export async function restoreLanguage(): Promise<string> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  if (stored && !isAppLanguage(stored)) {
    const bundle = await storedExtra(stored);
    if (bundle) {
      i18n.addResourceBundle(stored, 'translation', nest(bundle.strings), true, true);
      await i18n.changeLanguage(stored);
    }
    return currentLanguage();
  }
  if (isAppLanguage(stored) && stored !== i18n.language) await i18n.changeLanguage(stored);
  return currentLanguage();
}

/** Switches the interface. An extra language must be loaded first (see loadExtraLanguage). */
export async function setAppLanguage(language: string): Promise<void> {
  await i18n.changeLanguage(language);
  await AsyncStorage.setItem(STORAGE_KEY, language);
}

/** The interface language now: a built-in one, or a downloaded extra one. */
export function currentLanguage(): string {
  const language = i18n.language;
  if (isAppLanguage(language)) return language;
  return language && i18n.hasResourceBundle(language, 'translation') ? language : 'en';
}

/** The built-in language whose server texts (pushes, emails) fit best: an extra language falls back to English. */
export function serverLanguage(): AppLanguage {
  const language = currentLanguage();
  return isAppLanguage(language) ? language : 'en';
}

export type LocalErrorCode = ErrorCode | 'NETWORK' | 'UNKNOWN';

/** Localised text for a server error code. */
export function errorMessage(code: LocalErrorCode | null | undefined): string {
  return i18n.t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: i18n.t('errors.UNKNOWN') });
}

export default i18n;

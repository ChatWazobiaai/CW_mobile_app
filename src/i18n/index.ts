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

const STORAGE_KEY = 'cw.language';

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

/** Applies the language the user picked on this device last time. */
export async function restoreLanguage(): Promise<AppLanguage> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  if (isAppLanguage(stored) && stored !== i18n.language) await i18n.changeLanguage(stored);
  return currentLanguage();
}

export async function setAppLanguage(language: AppLanguage): Promise<void> {
  await i18n.changeLanguage(language);
  await AsyncStorage.setItem(STORAGE_KEY, language);
}

export function currentLanguage(): AppLanguage {
  return isAppLanguage(i18n.language) ? i18n.language : 'en';
}

export type LocalErrorCode = ErrorCode | 'NETWORK' | 'UNKNOWN';

/** Localised text for a server error code. */
export function errorMessage(code: LocalErrorCode | null | undefined): string {
  return i18n.t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: i18n.t('errors.UNKNOWN') });
}

export default i18n;

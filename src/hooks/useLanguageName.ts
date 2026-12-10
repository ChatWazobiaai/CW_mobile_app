import { useCallback } from 'react';

import { useAppSelector } from '@/store/hooks';

/** Resolves a language code to its display name using the list served by the API. */
export function useLanguageName(): (code: string | null | undefined) => string {
  const languages = useAppSelector((state) => state.preferences.languages);
  return useCallback(
    (code) => {
      if (!code) return '';
      const match = languages.find((language) => language.code === code);
      return match ? match.name : code.toUpperCase();
    },
    [languages],
  );
}

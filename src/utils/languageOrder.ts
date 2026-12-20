import type { LanguageOption } from '@/types/shared';

import type { LanguageChoices } from '@/hooks/useLanguageChoices';

/** In Nigeria the three largest peoples' languages lead, in this order, before the rest A to Z. */
const NIGERIA_FIRST = ['ig', 'ha', 'yo'];
/** How many of the most-picked languages are lifted to the top. */
const MOST_USED = 5;

export type LanguageSection = 'favourites' | 'mostUsed' | 'all';
export type LanguageRow = { kind: 'header'; section: LanguageSection } | { kind: 'language'; language: LanguageOption };

const byName = (a: LanguageOption, b: LanguageOption) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

/** A to Z, with Igbo, Hausa and Yoruba first when Nigeria is the chosen region. */
export function sortLanguages(languages: LanguageOption[], region: string | null): LanguageOption[] {
  const sorted = [...languages].sort(byName);
  if (region !== 'NG') return sorted;
  const lead = NIGERIA_FIRST.map((code) => sorted.find((language) => language.code === code)).filter((each): each is LanguageOption => Boolean(each));
  return [...lead, ...sorted.filter((language) => !NIGERIA_FIRST.includes(language.code))];
}

/**
 * The list as shown: favourites first, then the most picked, then everything else in order.
 * Each language appears once; a section is left out when it is empty.
 */
export function arrangeLanguages(languages: LanguageOption[], region: string | null, choices: LanguageChoices): LanguageRow[] {
  const ordered = sortLanguages(languages, region);
  const uses = (code: string) => choices.uses[code] ?? 0;
  const favourites = ordered.filter((language) => choices.favourites.includes(language.code)).sort((a, b) => uses(b.code) - uses(a.code));
  const taken = new Set(favourites.map((language) => language.code));
  const mostUsed = ordered
    .filter((language) => !taken.has(language.code) && uses(language.code) > 0)
    .sort((a, b) => uses(b.code) - uses(a.code))
    .slice(0, MOST_USED);
  mostUsed.forEach((language) => taken.add(language.code));
  const rest = ordered.filter((language) => !taken.has(language.code));

  const rows: LanguageRow[] = [];
  const add = (section: LanguageSection, list: LanguageOption[]) => {
    if (list.length === 0) return;
    rows.push({ kind: 'header', section });
    list.forEach((language) => rows.push({ kind: 'language', language }));
  };
  add('favourites', favourites);
  add('mostUsed', mostUsed);
  // With nothing starred or used yet the list needs no heading at all.
  if (rows.length === 0) rest.forEach((language) => rows.push({ kind: 'language', language }));
  else add('all', rest);
  return rows;
}

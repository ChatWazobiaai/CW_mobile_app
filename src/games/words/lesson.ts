import type { BankEntry } from '../progress';
import { CONCEPT_ICONS, itemsFor, shuffle, type WordItem, type WordLanguage } from './data';

/**
 * Language Builder exercises:
 * - picture: a picture, pick the word
 * - listen: hear the word, pick its meaning
 * - meaning: read the word, pick its meaning
 * - blank: a phrase with one word missing, pick the word
 */
export type Exercise =
  | { kind: 'picture'; item: WordItem; options: WordItem[] }
  | { kind: 'listen'; item: WordItem; options: WordItem[] }
  | { kind: 'meaning'; item: WordItem; options: WordItem[] }
  | { kind: 'blank'; item: WordItem; before: string; after: string; answer: string; choices: string[] };

export const LESSON_LENGTH = 10;

/** Words of the phrase (no punctuation), or null when it cannot be split (one word, or a script without spaces). */
function phraseWords(item: WordItem): string[] | null {
  if (item.language === 'ja') return null;
  const words = item.text.split(/\s+/).filter(Boolean);
  return words.length >= 2 ? words : null;
}

const bare = (word: string) => word.replace(/[?¿!¡.,]/g, '');

function blankFor(item: WordItem, pool: WordItem[], random: () => number): Exercise | null {
  const words = phraseWords(item);
  if (!words) return null;
  const at = Math.floor(random() * words.length);
  const answer = bare(words[at]!);
  if (!answer) return null;
  const decoys = shuffle(
    [...new Set(pool.flatMap((other) => other.text.split(/\s+/)).map(bare))].filter((word) => word && word.toLowerCase() !== answer.toLowerCase()),
    random,
  ).slice(0, 3);
  if (decoys.length < 3) return null;
  const tail = words[at]!.slice(answer.length);
  return {
    kind: 'blank',
    item,
    before: words.slice(0, at).join(' '),
    after: `${tail}${at + 1 < words.length ? ' ' : ''}${words.slice(at + 1).join(' ')}`.trim(),
    answer,
    choices: shuffle([answer, ...decoys], random),
  };
}

function optionsFor(item: WordItem, pool: WordItem[], random: () => number, filter: (other: WordItem) => boolean = () => true): WordItem[] {
  const decoys = shuffle(
    pool.filter((other) => other.key !== item.key && filter(other)),
    random,
  ).slice(0, 3);
  return shuffle([item, ...decoys], random);
}

/**
 * A lesson of ten: new words first (not yet in the Word Bank), then words that are due, then the rest,
 * each turned into whichever exercise suits it.
 */
export function buildLesson(
  language: WordLanguage,
  bank: Record<string, BankEntry>,
  /** True when a word reads the same as its meaning in the app's language (English words for an English speaker). */
  readsAsMeaning: (item: WordItem) => boolean = () => false,
  random: () => number = Math.random,
  now = Date.now(),
): Exercise[] {
  const pool = [...itemsFor(language, 'everyday'), ...itemsFor(language, 'phrases')];
  const fresh = shuffle(pool.filter((item) => !bank[item.key]), random);
  const due = shuffle(pool.filter((item) => bank[item.key] && bank[item.key]!.due <= now), random);
  const rest = shuffle(pool.filter((item) => bank[item.key] && bank[item.key]!.due > now), random);
  const chosen = [...fresh.slice(0, 6), ...due, ...fresh.slice(6), ...rest].slice(0, LESSON_LENGTH);

  return shuffle(chosen, random).map((item, i): Exercise => {
    const kinds: Exercise['kind'][] = [];
    if (item.concept && CONCEPT_ICONS[item.concept]) kinds.push('picture');
    if (phraseWords(item)) kinds.push('blank');
    kinds.push('listen');
    // "What does this mean?" is no question when the word is already in the reader's language.
    if (!readsAsMeaning(item)) kinds.push('meaning');
    // Rotate through what suits the word so a lesson mixes exercise types.
    const kind = kinds[i % kinds.length]!;
    if (kind === 'blank') {
      const blank = blankFor(item, pool, random);
      if (blank) return blank;
    }
    if (kind === 'picture') return { kind, item, options: optionsFor(item, pool, random, (other) => Boolean(other.concept && CONCEPT_ICONS[other.concept])) };
    if (kind === 'listen') return { kind, item, options: optionsFor(item, pool, random) };
    if (readsAsMeaning(item)) return { kind: 'listen', item, options: optionsFor(item, pool, random) };
    return { kind: 'meaning', item, options: optionsFor(item, pool, random) };
  });
}

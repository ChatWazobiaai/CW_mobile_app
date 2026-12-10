import type { AiLevel } from './ai';

export interface WhotLevel {
  number: AiLevel;
  /** Translation key under games.whot.level. */
  key: 'street' | 'oshodi' | 'island' | 'master';
  /** Computer players at the table (names are people, so not translated). */
  opponents: string[];
}

export const WHOT_LEVELS: WhotLevel[] = [
  { number: 1, key: 'street', opponents: ['Tunde'] },
  { number: 2, key: 'oshodi', opponents: ['Mama Chioma'] },
  { number: 3, key: 'island', opponents: ['Musa'] },
  { number: 4, key: 'master', opponents: ['Alhaji Bello', 'Madam Kemi'] },
];

export const whotLevel = (number: number): WhotLevel => WHOT_LEVELS.find((level) => level.number === number) ?? WHOT_LEVELS[0]!;

/** Turns of your own within which a win earns the speed star. */
export const QUICK_TURNS = 14;

/** One star for winning, one for winning quickly, one for leaving every opponent with 4+ cards. */
export function whotStars(myTurns: number, opponentCards: number[]): number {
  return 1 + (myTurns <= QUICK_TURNS ? 1 : 0) + (opponentCards.every((count) => count >= 4) ? 1 : 0);
}

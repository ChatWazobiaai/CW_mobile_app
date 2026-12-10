import { api } from '@/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/** What the player has reached in each game, kept on the device. */
export interface GameProgress {
  match: { unlocked: number; stars: Record<number, number>; best: Record<number, number> };
  puzzle: { unlocked: number; stars: Record<number, number> };
  ayo: { wins: number; losses: number; draws: number };
  whot: { unlocked: number; stars: Record<number, number>; wins: number; losses: number; streak: number; bestStreak: number };
  ludo: { wins: number; losses: number; pidgin: boolean; double: boolean };
  /** Danfo Run: `ride` is how the player last chose to run, on foot or driving a danfo. */
  danfo: { best: number; cowries: number; gems: number; runs: number; ride: 'foot' | 'danfo' };
  /** Pronunciation challenge: highest stage reached and stars per stage, per language. */
  speak: { unlocked: Record<string, number>; stars: Record<string, number>; streak: number; bestStreak: number };
  /** Language Builder: points earned and the language last chosen. */
  builder: { xp: number; language: string | null; sessions: number };
  /** Every word met in the word games, keyed by item key (`yo:water`), with its flashcard schedule. */
  bank: Record<string, BankEntry>;
  /** How the games hub lays out its games. */
  hubView: 'list' | 'grid';
  /** Games pinned to the top of the hub, in the order they were pinned. */
  pinned: string[];
}

/** A word in the Word Bank. Flashcards use Leitner boxes: right moves a card up a box, wrong back to box 0. */
export interface BankEntry {
  box: number;
  /** When the card is next due, ms since epoch. */
  due: number;
  seen: number;
  right: number;
  added: number;
  /** Where it was first met: say, builder or danfo. */
  from: 'say' | 'builder' | 'danfo';
}

/** Days until a card in each box comes back. */
export const BOX_DAYS = [0, 1, 3, 7, 16] as const;
const DAY = 24 * 60 * 60 * 1000;

/** A card's entry after an answer. */
export function reviewed(entry: BankEntry, right: boolean, now = Date.now()): BankEntry {
  const box = right ? Math.min(entry.box + 1, BOX_DAYS.length - 1) : 0;
  return { ...entry, box, due: now + (BOX_DAYS[box] ?? 0) * DAY, seen: entry.seen + 1, right: entry.right + (right ? 1 : 0) };
}

/** Adds words to the Word Bank; words already there keep their schedule. */
export function addToBank(keys: string[], from: BankEntry['from']) {
  const now = Date.now();
  return updateProgress((current) => {
    const fresh = keys.filter((key) => !current.bank[key]);
    if (fresh.length === 0) return current;
    const bank = { ...current.bank };
    for (const key of fresh) bank[key] = { box: 0, due: now, seen: 0, right: 0, added: now, from };
    return { ...current, bank };
  });
}

const KEY = 'games.progress.v1';

const empty = (): GameProgress => ({
  match: { unlocked: 1, stars: {}, best: {} },
  puzzle: { unlocked: 1, stars: {} },
  ayo: { wins: 0, losses: 0, draws: 0 },
  whot: { unlocked: 1, stars: {}, wins: 0, losses: 0, streak: 0, bestStreak: 0 },
  ludo: { wins: 0, losses: 0, pidgin: true, double: false },
  danfo: { best: 0, cowries: 0, gems: 0, runs: 0, ride: 'foot' },
  speak: { unlocked: {}, stars: {}, streak: 0, bestStreak: 0 },
  builder: { xp: 0, language: null, sessions: 0 },
  bank: {},
  hubView: 'list',
  pinned: [],
});

let cache: GameProgress | null = null;
const listeners = new Set<(progress: GameProgress) => void>();

export async function loadProgress(): Promise<GameProgress> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<GameProgress>) : {};
    const base = empty();
    cache = {
      match: { ...base.match, ...parsed.match },
      puzzle: { ...base.puzzle, ...parsed.puzzle },
      ayo: { ...base.ayo, ...parsed.ayo },
      whot: { ...base.whot, ...parsed.whot },
      ludo: { ...base.ludo, ...parsed.ludo },
      danfo: { ...base.danfo, ...parsed.danfo },
      speak: { ...base.speak, ...parsed.speak },
      builder: { ...base.builder, ...parsed.builder },
      bank: { ...parsed.bank },
      hubView: parsed.hubView === 'grid' ? 'grid' : 'list',
      pinned: Array.isArray(parsed.pinned) ? parsed.pinned.filter((key): key is string => typeof key === 'string') : [],
    };
  } catch {
    cache = empty();
  }
  return cache;
}

export async function updateProgress(change: (current: GameProgress) => GameProgress): Promise<GameProgress> {
  const next = change(await loadProgress());
  cache = next;
  listeners.forEach((listener) => listener(next));
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  scheduleScoreSync();
  return next;
}

const sum = (record: Record<string | number, number>) => Object.values(record).reduce((total, value) => total + value, 0);

/** The numbers each game puts on the scoreboard. The server keeps the highest it has seen. */
export function scoresFrom(progress: GameProgress): Record<string, number> {
  return {
    danfo: Math.floor(progress.danfo.best),
    match: sum(progress.match.stars),
    puzzle: sum(progress.puzzle.stars),
    whot: progress.whot.wins,
    ludo: progress.ludo.wins,
    ayo: progress.ayo.wins,
    speak: sum(progress.speak.stars),
    builder: Math.floor(progress.builder.xp),
  };
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;

/** Sends the scores now; a failure (offline, signed out) waits for the next change or visit. */
export async function syncScores(): Promise<void> {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = null;
  await api.submitScores(scoresFrom(await loadProgress())).catch(() => undefined);
}

function scheduleScoreSync() {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void syncScores(), 4000);
}

/** Records a finished level: keeps the best stars and score, and opens the next level. */
export function recordLevel(game: 'match' | 'puzzle', level: number, stars: number, score?: number) {
  return updateProgress((current) => {
    const section = current[game];
    const best = game === 'match' && score !== undefined ? { ...current.match.best, [level]: Math.max(current.match.best[level] ?? 0, score) } : undefined;
    return {
      ...current,
      [game]: {
        ...section,
        unlocked: stars > 0 ? Math.max(section.unlocked, level + 1) : section.unlocked,
        stars: { ...section.stars, [level]: Math.max(section.stars[level] ?? 0, stars) },
        ...(best ? { best } : {}),
      },
    };
  });
}

export function useGameProgress(): GameProgress | null {
  const [progress, setProgress] = useState<GameProgress | null>(cache);
  const refresh = useCallback(() => {
    void loadProgress().then(setProgress);
  }, []);
  useEffect(() => {
    refresh();
    listeners.add(setProgress);
    return () => {
      listeners.delete(setProgress);
    };
  }, [refresh]);
  return progress;
}

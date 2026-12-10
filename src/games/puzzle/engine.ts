import { between, seeded } from '../random';

/**
 * Pattern Puzzle: slide the tiles back into place to rebuild a cloth pattern inspired by West
 * African textiles. Levels never run out; boards grow from 3x3 to 5x5 and the shuffles get longer.
 */

/** Earthy palettes after kente, adire indigo, bogolan mud cloth, aso-oke and ankara prints. */
export const PALETTES: { name: string; colors: [string, string, string, string] }[] = [
  { name: 'kente', colors: ['#F2B705', '#0B7A3E', '#C1121F', '#111111'] },
  { name: 'adire', colors: ['#1B2A6B', '#3D5AA8', '#E9EEF8', '#0E1640'] },
  { name: 'bogolan', colors: ['#5B3A1E', '#C9A77C', '#F1E4CF', '#2B1A0C'] },
  { name: 'asooke', colors: ['#7A1F5C', '#E3B23C', '#F7E7C1', '#3C0F2E'] },
  { name: 'ankara', colors: ['#E4572E', '#29335C', '#F3A712', '#A8C686'] },
  { name: 'sahel', colors: ['#C2502A', '#E8C07D', '#2F5D50', '#F4EAD5'] },
];

export type Motif = 'diamond' | 'zigzag' | 'circle' | 'cross' | 'triangle' | 'stripe';
export const MOTIFS: Motif[] = ['diamond', 'zigzag', 'circle', 'cross', 'triangle', 'stripe'];

export interface PuzzleLevel {
  number: number;
  size: number;
  /** Random slides used to mix the board; also the move count for three stars. */
  par: number;
  seed: number;
  palette: number;
  /** Bands of motifs from top to bottom. */
  bands: Motif[];
  /** Index into the proverb list shown when the level is solved. */
  proverb: number;
}

export function puzzleLevel(n: number, proverbCount: number): PuzzleLevel {
  const random = seeded(n * 6151 + 3);
  const size = n <= 8 ? 3 : n <= 30 ? 4 : 5;
  const par = size === 3 ? Math.min(40, 14 + n * 3) : size === 4 ? Math.min(120, 40 + (n - 8) * 4) : Math.min(220, 90 + (n - 30) * 3);
  const bandCount = between(random, 3, 5);
  const bands = Array.from({ length: bandCount }, () => MOTIFS[between(random, 0, MOTIFS.length - 1)]!);
  return {
    number: n,
    size,
    par,
    seed: n * 977 + 1,
    palette: (n - 1) % PALETTES.length,
    bands,
    proverb: (n - 1) % proverbCount,
  };
}

/** `tiles[cell]` is the tile shown in that cell; the highest number is the gap. */
export type Tiles = number[];

export function solvedTiles(size: number): Tiles {
  return Array.from({ length: size * size }, (_, i) => i);
}

export const isSolved = (tiles: Tiles) => tiles.every((tile, cell) => tile === cell);

const gapOf = (tiles: Tiles) => tiles.indexOf(tiles.length - 1);

/** Mixes the board with random slides from the solved state, so it can always be solved. */
export function shuffledTiles(level: PuzzleLevel): Tiles {
  const random = seeded(level.seed);
  const { size } = level;
  for (;;) {
    const tiles = solvedTiles(size);
    let previousGap = -1;
    for (let i = 0; i < level.par; i += 1) {
      const gap = gapOf(tiles);
      const options = neighbours(size, gap).filter((cell) => cell !== previousGap);
      const pick = options[Math.floor(random() * options.length)]!;
      [tiles[gap], tiles[pick]] = [tiles[pick]!, tiles[gap]!];
      previousGap = gap;
    }
    if (!isSolved(tiles)) return tiles;
  }
}

function neighbours(size: number, cell: number): number[] {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const out: number[] = [];
  if (row > 0) out.push(cell - size);
  if (row < size - 1) out.push(cell + size);
  if (col > 0) out.push(cell - 1);
  if (col < size - 1) out.push(cell + 1);
  return out;
}

/**
 * Taps a cell. A tile in the same row or column as the gap slides towards it, pushing any tiles in
 * between along. Returns the new tiles and how many tiles moved (0 when the tap does nothing).
 */
export function slide(tiles: Tiles, size: number, cell: number): { tiles: Tiles; moved: number } {
  const gap = gapOf(tiles);
  const sameRow = Math.floor(gap / size) === Math.floor(cell / size);
  const sameCol = gap % size === cell % size;
  if (cell === gap || (!sameRow && !sameCol)) return { tiles, moved: 0 };
  const step = sameRow ? (cell > gap ? 1 : -1) : cell > gap ? size : -size;
  const next = [...tiles];
  let at = gap;
  let moved = 0;
  while (at !== cell) {
    next[at] = next[at + step]!;
    at += step;
    moved += 1;
  }
  next[cell] = tiles.length - 1;
  return { tiles: next, moved };
}

/** Three stars within par, two within 1.6 times par, otherwise one. */
export function puzzleStars(level: PuzzleLevel, moves: number): number {
  if (moves <= level.par) return 3;
  if (moves <= Math.round(level.par * 1.6)) return 2;
  return 1;
}

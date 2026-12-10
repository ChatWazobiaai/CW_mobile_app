import { between, seeded } from '../random';

/**
 * Market Match: swap neighbouring market items to line up three or more of a kind.
 * Pure game logic with no React, so it can be tested on its own.
 *
 * Special pieces:
 * - four in a row makes a cutter that clears its whole row (`row`) or column (`column`);
 * - an L or T shape makes a calabash `burst` that clears the 3x3 square around it;
 * - five in a row makes a golden cowrie `star`; swap it with any item to clear every item of that kind.
 */

export const ROWS = 8;
export const COLS = 8;
/** Item kinds, in the order the pieces are drawn: cowrie, leaf, chalk, kola nut, bead, calabash. */
export const KIND_COUNT = 6;

export type Special = 'none' | 'row' | 'column' | 'burst' | 'star';

export interface Piece {
  id: number;
  kind: number;
  special: Special;
}

export type Board = (Piece | null)[][];

export interface Pos {
  row: number;
  col: number;
}

export interface Goal {
  kind: number;
  count: number;
}

export interface MatchLevel {
  number: number;
  moves: number;
  /** How many different items appear; more kinds make matches rarer. */
  kinds: number;
  /** Score needed for one, two and three stars. One star passes the level. */
  stars: [number, number, number];
  /** Items to collect besides reaching the score. */
  goals: Goal[];
}

export interface ClearedPiece extends Pos {
  piece: Piece;
}

/** One round of clearing, special-making and falling. A move is one or more of these. */
export interface CascadeStep {
  cleared: ClearedPiece[];
  /** New special pieces, already placed in `board`. */
  created: (Pos & { piece: Piece })[];
  /** The board after the clear, with pieces fallen and new ones dropped in from the top. */
  board: Board;
  score: number;
}

export interface MoveResult {
  valid: boolean;
  /** The board right after the swap, before anything clears. */
  swapped: Board;
  steps: CascadeStep[];
  /** True when no move was left and the items were reshuffled. */
  reshuffled: boolean;
  final: Board;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Level `n` (from 1) is always the same, and levels never run out. */
export function matchLevel(n: number): MatchLevel {
  const random = seeded(n * 7919 + 13);
  const kinds = n <= 2 ? 4 : n <= 12 ? 5 : 6;
  const moves = clamp(25 - Math.floor(n / 6), 16, 25);
  // Points an unskilled (random) player averages per move with this many kinds, measured by simulation.
  const perMove = kinds === 4 ? 700 : kinds === 5 ? 250 : 150;
  // The bar rises slowly with the level, from half of that average towards nine tenths.
  const pass = Math.round((moves * perMove * (0.5 + Math.min(0.4, n * 0.008))) / 10) * 10;
  const goals: Goal[] = [];
  if (n >= 3) {
    const first = between(random, 0, kinds - 1);
    const count = clamp(Math.round(moves * (0.55 + Math.min(0.55, n * 0.007))), 8, 32);
    goals.push({ kind: first, count });
    if (n >= 10) {
      let second = between(random, 0, kinds - 1);
      if (second === first) second = (second + 1) % kinds;
      goals.push({ kind: second, count: Math.max(6, Math.round(count * 0.7)) });
    }
  }
  return {
    number: n,
    moves,
    kinds,
    stars: [pass, Math.round((pass * 1.45) / 10) * 10, Math.round((pass * 2) / 10) * 10],
    goals,
  };
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

const inside = (row: number, col: number) => row >= 0 && row < ROWS && col >= 0 && col < COLS;

export function adjacent(a: Pos, b: Pos): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

interface Group {
  kind: number;
  cells: Pos[];
  longestRow: number;
  longestColumn: number;
}

/** All lines of three or more, joined where lines of the same kind cross or touch. */
export function findGroups(board: Board): Group[] {
  const owner = new Map<string, number>();
  const parent: number[] = [];
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
  const runs: { cells: Pos[]; kind: number; horizontal: boolean }[] = [];

  for (const horizontal of [true, false]) {
    const outer = horizontal ? ROWS : COLS;
    const inner = horizontal ? COLS : ROWS;
    for (let a = 0; a < outer; a += 1) {
      let start = 0;
      for (let b = 1; b <= inner; b += 1) {
        const at = (i: number) => (horizontal ? board[a]![i] : board[i]![a]);
        const current = b < inner ? at(b) : null;
        const first = at(start);
        if (current && first && current.kind === first.kind && current.special !== 'star' && first.special !== 'star') continue;
        if (first && first.special !== 'star' && b - start >= 3) {
          const cells: Pos[] = [];
          for (let i = start; i < b; i += 1) cells.push(horizontal ? { row: a, col: i } : { row: i, col: a });
          runs.push({ cells, kind: first.kind, horizontal });
        }
        start = b;
      }
    }
  }

  runs.forEach((_, index) => parent.push(index));
  runs.forEach((run, index) => {
    for (const cell of run.cells) {
      const key = `${cell.row},${cell.col}`;
      const other = owner.get(key);
      if (other === undefined) owner.set(key, index);
      else parent[find(index)] = find(other);
    }
  });

  const groups = new Map<number, Group>();
  runs.forEach((run, index) => {
    const root = find(index);
    const group = groups.get(root) ?? { kind: run.kind, cells: [], longestRow: 0, longestColumn: 0 };
    for (const cell of run.cells) {
      if (!group.cells.some((c) => c.row === cell.row && c.col === cell.col)) group.cells.push(cell);
    }
    if (run.horizontal) group.longestRow = Math.max(group.longestRow, run.cells.length);
    else group.longestColumn = Math.max(group.longestColumn, run.cells.length);
    groups.set(root, group);
  });
  return [...groups.values()];
}

/** The special piece a group earns, if any. */
function specialFor(group: Group): Special {
  if (group.longestRow >= 5 || group.longestColumn >= 5) return 'star';
  if (group.longestRow >= 3 && group.longestColumn >= 3) return 'burst';
  if (group.longestRow === 4) return 'row';
  if (group.longestColumn === 4) return 'column';
  return 'none';
}

/** The kind that appears most on the board, which a triggered star clears. */
function commonestKind(board: Board): number {
  const counts = new Map<number, number>();
  for (const row of board) for (const piece of row) if (piece && piece.special !== 'star') counts.set(piece.kind, (counts.get(piece.kind) ?? 0) + 1);
  let best = 0;
  let bestCount = -1;
  counts.forEach((count, kind) => {
    if (count > bestCount) {
      best = kind;
      bestCount = count;
    }
  });
  return best;
}

export class MatchGame {
  readonly level: MatchLevel;
  board: Board;
  private random: () => number;
  private nextId = 1;

  constructor(level: MatchLevel, seed = level.number * 104729 + 7) {
    this.level = level;
    this.random = seeded(seed);
    this.board = this.freshBoard();
  }

  private newPiece(kind?: number, special: Special = 'none'): Piece {
    return { id: this.nextId++, kind: kind ?? Math.floor(this.random() * this.level.kinds), special };
  }

  /** A full board with no ready-made lines and at least one possible move. */
  private freshBoard(): Board {
    for (;;) {
      const board: Board = [];
      for (let row = 0; row < ROWS; row += 1) {
        const line: (Piece | null)[] = [];
        for (let col = 0; col < COLS; col += 1) {
          let kind: number;
          do {
            kind = Math.floor(this.random() * this.level.kinds);
          } while (
            (col >= 2 && line[col - 1]!.kind === kind && line[col - 2]!.kind === kind) ||
            (row >= 2 && board[row - 1]![col]!.kind === kind && board[row - 2]![col]!.kind === kind)
          );
          line.push(this.newPiece(kind));
        }
        board.push(line);
      }
      if (findMove(board)) return board;
    }
  }

  /**
   * Swaps two neighbours and plays out everything that follows. An invalid swap (no line made
   * and no golden cowrie involved) changes nothing.
   */
  swap(a: Pos, b: Pos): MoveResult {
    const swapped = cloneBoard(this.board);
    const first = swapped[a.row]![a.col];
    const second = swapped[b.row]![b.col];
    if (!adjacent(a, b) || !first || !second) return { valid: false, swapped, steps: [], reshuffled: false, final: this.board };
    swapped[a.row]![a.col] = second;
    swapped[b.row]![b.col] = first;

    const steps: CascadeStep[] = [];
    let board = swapped;
    const starAt = first.special === 'star' ? b : second.special === 'star' ? a : null;
    if (starAt) {
      // The golden cowrie now sits where the other piece was; it takes every item of that kind.
      const starPos = starAt === b ? b : a;
      const partner = starAt === b ? second : first;
      const clear: Pos[] = [starPos];
      for (let row = 0; row < ROWS; row += 1)
        for (let col = 0; col < COLS; col += 1) {
          const piece = board[row]![col];
          if (!piece) continue;
          if (partner.special === 'star' || (piece.kind === partner.kind && piece.special !== 'star')) clear.push({ row, col });
        }
      const step = this.clearAndDrop(board, clear, [], steps.length);
      steps.push(step);
      board = step.board;
    } else if (findGroups(board).length === 0) {
      return { valid: false, swapped, steps: [], reshuffled: false, final: this.board };
    }

    for (;;) {
      const groups = findGroups(board);
      if (groups.length === 0) break;
      const clear: Pos[] = [];
      const create: (Pos & { piece: Piece })[] = [];
      for (const group of groups) {
        clear.push(...group.cells);
        const special = specialFor(group);
        if (special === 'none') continue;
        // The new special appears where the player moved, or in the middle of the line.
        const moved = steps.length === 0 ? group.cells.find((c) => (c.row === a.row && c.col === a.col) || (c.row === b.row && c.col === b.col)) : undefined;
        const spot = moved ?? group.cells[Math.floor(group.cells.length / 2)]!;
        create.push({ ...spot, piece: this.newPiece(group.kind, special) });
      }
      const step = this.clearAndDrop(board, clear, create, steps.length);
      steps.push(step);
      board = step.board;
    }

    let reshuffled = false;
    if (!findMove(board)) {
      board = this.reshuffle(board);
      reshuffled = true;
    }
    this.board = board;
    return { valid: true, swapped, steps, reshuffled, final: board };
  }

  /** Clears the cells (setting off any special pieces among them), places new specials, then drops. */
  private clearAndDrop(source: Board, cells: Pos[], create: (Pos & { piece: Piece })[], depth: number): CascadeStep {
    const board = cloneBoard(source);
    const cleared = new Map<string, ClearedPiece>();
    const queue = [...cells];
    while (queue.length > 0) {
      const { row, col } = queue.shift()!;
      const key = `${row},${col}`;
      const piece = board[row]![col];
      if (!piece || cleared.has(key)) continue;
      cleared.set(key, { row, col, piece });
      if (piece.special === 'row') for (let c = 0; c < COLS; c += 1) queue.push({ row, col: c });
      if (piece.special === 'column') for (let r = 0; r < ROWS; r += 1) queue.push({ row: r, col });
      if (piece.special === 'burst')
        for (let r = row - 1; r <= row + 1; r += 1) for (let c = col - 1; c <= col + 1; c += 1) if (inside(r, c)) queue.push({ row: r, col: c });
      if (piece.special === 'star' && depth > 0) {
        // A golden cowrie set off by another special takes the commonest item.
        const kind = commonestKind(board);
        for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) if (board[r]![c]?.kind === kind) queue.push({ row: r, col: c });
      }
    }
    for (const { row, col } of cleared.values()) board[row]![col] = null;
    for (const made of create) board[made.row]![made.col] = made.piece;

    // Everything falls down; new items drop in from the top.
    for (let col = 0; col < COLS; col += 1) {
      let write = ROWS - 1;
      for (let row = ROWS - 1; row >= 0; row -= 1) {
        const piece = board[row]![col];
        if (piece) {
          board[row]![col] = null;
          board[write]![col] = piece;
          write -= 1;
        }
      }
      for (let row = write; row >= 0; row -= 1) board[row]![col] = this.newPiece();
    }

    const score = cleared.size * 20 * (depth + 1) + create.length * 60;
    return { cleared: [...cleared.values()], created: create, board, score };
  }

  /** Rearranges the items (specials stay put) until there is a move and no ready-made line. */
  private reshuffle(board: Board): Board {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const pieces = board.flat().filter((p): p is Piece => p !== null && p.special === 'none');
      for (let i = pieces.length - 1; i > 0; i -= 1) {
        const j = Math.floor(this.random() * (i + 1));
        [pieces[i], pieces[j]] = [pieces[j]!, pieces[i]!];
      }
      const next = board.map((row) => row.map((p) => (p && p.special !== 'none' ? p : pieces.pop()!)));
      if (findGroups(next).length === 0 && findMove(next)) return next;
    }
    return this.freshBoard();
  }
}

/** A swap that does something, or null when the board is stuck. */
export function findMove(board: Board): [Pos, Pos] | null {
  for (let row = 0; row < ROWS; row += 1)
    for (let col = 0; col < COLS; col += 1) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ] as const) {
        const r2 = row + dr;
        const c2 = col + dc;
        if (!inside(r2, c2)) continue;
        const a = board[row]![col];
        const b = board[r2]![c2];
        if (!a || !b) continue;
        if (a.special === 'star' || b.special === 'star') return [{ row, col }, { row: r2, col: c2 }];
        const copy = cloneBoard(board);
        copy[row]![col] = b;
        copy[r2]![c2] = a;
        if (findGroups(copy).length > 0) return [{ row, col }, { row: r2, col: c2 }];
      }
    }
  return null;
}

/** Stars earned for a score: 0 means the level is not passed. */
export function starsFor(level: MatchLevel, score: number): number {
  return level.stars.filter((needed) => score >= needed).length;
}

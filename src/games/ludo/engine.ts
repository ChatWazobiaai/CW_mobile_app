/**
 * Ludo as played in Nigeria.
 *
 * 15×15 board, four colours going clockwise: red (top-left yard), green (top-right), yellow
 * (bottom-right), blue (bottom-left). Each token goes once round the 52-square track from its
 * colour's start, up its own home column and into the centre.
 *
 *  - A token leaves the yard only on a 6.
 *  - A 6 earns another roll (with two dice: a double does).
 *  - Landing on a lone rival token on an ordinary square captures it ("Chop am!"): it goes back
 *    to its yard and you roll again. Two or more rival tokens on one square form a block you may
 *    not land on. Start squares and the raised stars are safe: nobody is captured there.
 *  - Reaching the centre takes an exact count. First to bring all four home wins.
 */
export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';
export const COLORS: LudoColor[] = ['red', 'green', 'yellow', 'blue'];

/** -1 in the yard; 0–50 on the track (steps from own start); 51–55 home column; 56 home. */
export type Progress = number;
export const YARD = -1;
export const HOME = 56;
const TRACK_LAST = 50;

const START_OFFSET: Record<LudoColor, number> = { red: 0, green: 13, yellow: 26, blue: 39 };
/** Track squares (absolute index) where nobody can be captured. */
export const SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_SQUARES = new Set([8, 21, 34, 47]);

/** Grid cell [column, row] of each of the 52 track squares, starting at red's start. */
export const TRACK: [number, number][] = (() => {
  const cells: [number, number][] = [];
  const run = (from: [number, number], to: [number, number]) => {
    const [c0, r0] = from;
    const [c1, r1] = to;
    const steps = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0));
    for (let i = 0; i <= steps; i += 1) {
      cells.push([c0 + Math.sign(c1 - c0) * i, r0 + Math.sign(r1 - r0) * i]);
    }
  };
  run([1, 6], [5, 6]);
  run([6, 5], [6, 0]);
  run([7, 0], [7, 0]);
  run([8, 0], [8, 5]);
  run([9, 6], [14, 6]);
  run([14, 7], [14, 7]);
  run([14, 8], [9, 8]);
  run([8, 9], [8, 14]);
  run([7, 14], [7, 14]);
  run([6, 14], [6, 9]);
  run([5, 8], [0, 8]);
  run([0, 7], [0, 7]);
  run([0, 6], [0, 6]);
  return cells;
})();

/** Home column cells for progress 51–55, then the centre. */
const HOME_COLUMN: Record<LudoColor, [number, number][]> = {
  red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  green: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  blue: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
};
/** Centre triangle spot each colour's finished tokens sit on. */
const HOME_SPOT: Record<LudoColor, [number, number]> = { red: [6.35, 7], green: [7, 6.35], yellow: [7.65, 7], blue: [7, 7.65] };
/** Yard spots (cell centres, fractional) for the four tokens of each colour. */
const YARD_SPOTS: Record<LudoColor, [number, number][]> = {
  red: [[1.5, 1.5], [3.5, 1.5], [1.5, 3.5], [3.5, 3.5]],
  green: [[10.5, 1.5], [12.5, 1.5], [10.5, 3.5], [12.5, 3.5]],
  yellow: [[10.5, 10.5], [12.5, 10.5], [10.5, 12.5], [12.5, 12.5]],
  blue: [[1.5, 10.5], [3.5, 10.5], [1.5, 12.5], [3.5, 12.5]],
};

export const absoluteSquare = (color: LudoColor, progress: Progress) => (START_OFFSET[color] + progress) % 52;

/** Board position (cell coordinates, centre of the cell) of a token. */
export function cellOf(color: LudoColor, progress: Progress, token: number): [number, number] {
  if (progress === YARD) {
    const [x, y] = YARD_SPOTS[color][token]!;
    return [x - 0.5, y - 0.5];
  }
  if (progress >= HOME) return HOME_SPOT[color];
  if (progress > TRACK_LAST) return HOME_COLUMN[color][progress - TRACK_LAST - 1]!;
  return TRACK[absoluteSquare(color, progress)]!;
}

export interface LudoPlayer {
  color: LudoColor;
  /** Human players tap; computer players choose for themselves. */
  human: boolean;
  tokens: Progress[];
}

export interface LudoState {
  players: LudoPlayer[];
  turn: number;
  /** Dice values still to use this turn; empty means roll. */
  dice: number[];
  /** Two dice per roll, or one. */
  double: boolean;
  /** Rolls again once these dice are used. */
  bonus: boolean;
  /** Players in the order they finished. */
  finished: number[];
  winner: number | null;
}

export interface LudoMove {
  player: number;
  token: number;
  die: number;
  from: Progress;
  to: Progress;
  /** Rival tokens sent home: [player, token]. */
  captures: [number, number][];
}

export function newLudo(players: { color: LudoColor; human: boolean }[], double: boolean): LudoState {
  return {
    players: players.map((player) => ({ ...player, tokens: [YARD, YARD, YARD, YARD] })),
    turn: 0,
    dice: [],
    double,
    bonus: false,
    finished: [],
    winner: null,
  };
}

function rivalsOn(state: LudoState, player: number, square: number): [number, number][] {
  const found: [number, number][] = [];
  state.players.forEach((other, index) => {
    if (index === player) return;
    other.tokens.forEach((progress, token) => {
      if (progress >= 0 && progress <= TRACK_LAST && absoluteSquare(other.color, progress) === square) found.push([index, token]);
    });
  });
  return found;
}

/** Where `token` would end with `die`, or null when it cannot move. */
export function moveFor(state: LudoState, player: number, token: number, die: number): LudoMove | null {
  const me = state.players[player]!;
  const from = me.tokens[token]!;
  if (from >= HOME) return null;
  let to: Progress;
  if (from === YARD) {
    if (die !== 6) return null;
    to = 0;
  } else {
    to = from + die;
    if (to > HOME) return null;
  }
  let captures: [number, number][] = [];
  if (to <= TRACK_LAST) {
    const square = absoluteSquare(me.color, to);
    const rivals = rivalsOn(state, player, square);
    if (rivals.length > 0) {
      // Two or more tokens of one rival make a block.
      const byOwner = new Map<number, number>();
      rivals.forEach(([owner]) => byOwner.set(owner, (byOwner.get(owner) ?? 0) + 1));
      if ([...byOwner.values()].some((count) => count >= 2) && !SAFE_SQUARES.has(square)) return null;
      if (!SAFE_SQUARES.has(square)) captures = rivals;
    }
  }
  return { player, token, die, from, to, captures };
}

export function legalMoves(state: LudoState): LudoMove[] {
  const player = state.turn;
  const moves: LudoMove[] = [];
  const dice = [...new Set(state.dice)];
  for (const die of dice) {
    for (let token = 0; token < 4; token += 1) {
      const move = moveFor(state, player, token, die);
      if (move) moves.push(move);
    }
  }
  return moves;
}

export function roll(state: LudoState, random: () => number): LudoState {
  const one = () => 1 + Math.floor(random() * 6);
  const dice = state.double ? [one(), one()] : [one()];
  const bonus = state.double ? dice[0] === dice[1] : dice[0] === 6;
  return { ...state, dice, bonus };
}

function nextTurn(state: LudoState): number {
  let next = state.turn;
  for (let i = 0; i < state.players.length; i += 1) {
    next = (next + 1) % state.players.length;
    if (!state.finished.includes(next)) return next;
  }
  return state.turn;
}

/** Ends the turn when no die can be used, handing over (or rolling again on a bonus). */
export function passIfStuck(state: LudoState): LudoState {
  if (state.dice.length === 0 || legalMoves(state).length > 0) return state;
  return state.bonus ? { ...state, dice: [], bonus: false } : { ...state, dice: [], bonus: false, turn: nextTurn(state) };
}

export function applyLudoMove(state: LudoState, move: LudoMove): LudoState {
  const players = state.players.map((player) => ({ ...player, tokens: [...player.tokens] }));
  players[move.player]!.tokens[move.token] = move.to;
  for (const [owner, token] of move.captures) players[owner]!.tokens[token] = YARD;
  const used = [...state.dice];
  used.splice(used.indexOf(move.die), 1);
  const bonus = state.bonus || move.captures.length > 0 || move.to === HOME;
  let finished = state.finished;
  if (players[move.player]!.tokens.every((progress) => progress >= HOME) && !finished.includes(move.player)) {
    finished = [...finished, move.player];
  }
  const winner = state.winner ?? (finished.length > 0 ? finished[0]! : null);
  let next: LudoState = { ...state, players, dice: used, bonus, finished, winner };
  if (finished.length >= players.length - 1) return { ...next, dice: [] };
  if (finished.includes(move.player)) return { ...next, dice: [], bonus: false, turn: nextTurn(next) };
  if (used.length === 0) {
    next = bonus ? { ...next, bonus: false } : { ...next, bonus: false, turn: nextTurn(next) };
    return next;
  }
  return passIfStuck(next);
}

/** Track cells a move passes through, for the hop animation. */
export function pathOf(color: LudoColor, move: LudoMove): [number, number][] {
  if (move.from === YARD) return [cellOf(color, 0, move.token)];
  const cells: [number, number][] = [];
  for (let progress = move.from + 1; progress <= move.to; progress += 1) cells.push(cellOf(color, progress, move.token));
  return cells;
}

/** Computer choice: capture, get home, get out, reach safety, run from danger. */
export function chooseLudoMove(state: LudoState, moves: LudoMove[], random: () => number): LudoMove {
  const me = state.players[state.turn]!;
  const threat = (progress: Progress) => {
    if (progress < 0 || progress > TRACK_LAST) return 0;
    const square = absoluteSquare(me.color, progress);
    if (SAFE_SQUARES.has(square)) return 0;
    let danger = 0;
    state.players.forEach((other, index) => {
      if (index === state.turn) return;
      other.tokens.forEach((p) => {
        if (p < 0 || p > TRACK_LAST) return;
        const behind = (square - absoluteSquare(other.color, p) + 52) % 52;
        if (behind >= 1 && behind <= 6) danger += 1;
      });
    });
    return danger;
  };
  let best = moves[0]!;
  let bestScore = -Infinity;
  for (const move of moves) {
    let score = random() * 2;
    score += move.captures.length * 120;
    if (move.to === HOME) score += 90;
    if (move.from <= TRACK_LAST && move.to > TRACK_LAST) score += 60;
    if (move.from === YARD) score += 50;
    if (move.to <= TRACK_LAST && SAFE_SQUARES.has(absoluteSquare(me.color, move.to))) score += 25;
    score += threat(move.from) * 30;
    score -= threat(move.to) * 35;
    score += move.to * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

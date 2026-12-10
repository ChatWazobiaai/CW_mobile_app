import { SHAPES, activeShape, fullDeck, nextPlayer, playable, type Card, type Shape, type WhotMove, type WhotState } from './engine';

/**
 * How the computer plays at each level.
 *   1 Street Beginner   – any card it can, at random; often misses a chance to pass on an attack.
 *   2 Oshodi Hustler    – likes action cards, always passes attacks on, calls its strongest shape.
 *   3 Lagos Island Pro  – blocks: attacks when you are low, keeps Whot 20 for emergencies, remembers
 *                         the shapes you could not play.
 *   4 Naija Whot Master – also counts cards: knows what is left unseen and calls the shape you are
 *                         least likely to hold; chains Hold On / General Market to finish.
 */
export type AiLevel = 1 | 2 | 3 | 4;

/** What a sharp player can know from the table: shapes each player failed to follow. */
export interface TableMemory {
  /** players[i] has shown they hold none of these shapes. */
  missing: Set<Shape>[];
}

export const newMemory = (players: number): TableMemory => ({ missing: Array.from({ length: players }, () => new Set<Shape>()) });

/** Call after each move: a player who picked from the market instead of playing lacks the shape. */
export function remember(memory: TableMemory, before: WhotState, move: WhotMove): TableMemory {
  if (move.type !== 'draw') return memory;
  const missing = memory.missing.map((set) => new Set(set));
  // Picking up several cards for an attack refreshes the hand: what was known no longer holds.
  if (before.pending) {
    missing[before.turn] = new Set();
    return { missing };
  }
  const shape = activeShape(before);
  if (shape !== 'whot') missing[before.turn]!.add(shape);
  return { missing };
}

function bestCall(state: WhotState, player: number, hand: Card[], level: AiLevel, memory: TableMemory, random: () => number): Shape {
  if (level === 1) return SHAPES[Math.floor(random() * SHAPES.length)]!;
  const counts = new Map<Shape, number>(SHAPES.map((shape) => [shape, 0]));
  for (const card of hand) if (card.shape !== 'whot') counts.set(card.shape, (counts.get(card.shape) ?? 0) + 1);
  const next = nextPlayer(state, player);
  // Unseen cards of each shape (not in my hand, not on the pile): fewer means the opponent is less likely to hold it.
  const unseen = new Map<Shape, number>(SHAPES.map((shape) => [shape, 0]));
  if (level === 4) {
    const known = new Set([...hand, ...state.pile].map((card) => card.id));
    for (const card of fullDeck()) if (!known.has(card.id) && card.shape !== 'whot') unseen.set(card.shape, (unseen.get(card.shape) ?? 0) + 1);
  }
  let best: Shape = 'circle';
  let bestScore = -Infinity;
  for (const shape of SHAPES) {
    let score = (counts.get(shape) ?? 0) * 10;
    if (level >= 3 && memory.missing[next]?.has(shape)) score += 25;
    if (level === 4) score -= (unseen.get(shape) ?? 0) * 2;
    if (score > bestScore) {
      bestScore = score;
      best = shape;
    }
  }
  return best;
}

function scoreCard(state: WhotState, player: number, card: Card, hand: Card[], level: AiLevel, memory: TableMemory): number {
  const next = nextPlayer(state, player);
  const nextHand = state.players[next]!.hand.length;
  const rest = hand.filter((item) => item.id !== card.id);
  let score = card.number; // dump heavy cards first: they count against you if the market runs out
  if (card.shape === 'star') score += card.number;

  if (level >= 2) {
    if ([2, 5, 8, 14].includes(card.number)) score += 12;
    if (card.number === 1 && rest.some((item) => item.shape === card.shape || item.number === 1)) score += 14;
  }
  if (level >= 3) {
    // Blocking: hit an opponent who is close to finishing.
    if (nextHand <= 2 && [2, 5, 8].includes(card.number)) score += 40;
    if (card.number === 14 && state.players.some((p, i) => i !== player && p.hand.length <= 2)) score += 30;
    // Keep Whot 20 for when nothing else works.
    if (card.shape === 'whot') score -= 50;
    // Leave the next player on a shape they are known to lack.
    if (card.shape !== 'whot' && memory.missing[next]?.has(card.shape)) score += 18;
  }
  if (level === 4) {
    // Finish with a chain: Hold On / General Market that keep the turn, ending on the last card.
    const keepsTurn = card.number === 1 || card.number === 14 || (state.players.length === 2 && card.number === 8);
    if (keepsTurn && rest.length > 0 && rest.every((item) => item.shape === card.shape || item.shape === 'whot' || item.number === card.number)) {
      score += 60;
    }
    // Do not strand yourself: prefer cards that leave a follow-up of the same shape.
    if (rest.length > 0 && !rest.some((item) => item.shape === card.shape || item.shape === 'whot')) score -= 6;
  }
  return score;
}

export function chooseMove(state: WhotState, level: AiLevel, memory: TableMemory, random: () => number): WhotMove {
  const player = state.turn;
  const hand = state.players[player]!.hand;
  const options = playable(state, player);
  if (options.length === 0) return { type: 'draw' };

  if (state.pending) {
    // Passing an attack on: beginners often just take the cards.
    if (level === 1 && random() < 0.6) return { type: 'draw' };
    return { type: 'play', cardId: options[0]!.id };
  }

  if (level === 1) {
    const card = options[Math.floor(random() * options.length)]!;
    return { type: 'play', cardId: card.id, call: card.shape === 'whot' ? bestCall(state, player, hand, level, memory, random) : undefined };
  }

  let best = options[0]!;
  let bestScore = -Infinity;
  for (const card of options) {
    const score = scoreCard(state, player, card, hand, level, memory) + random() * (level === 2 ? 6 : 1);
    if (score > bestScore) {
      bestScore = score;
      best = card;
    }
  }
  const rest = hand.filter((item) => item.id !== best.id);
  return {
    type: 'play',
    cardId: best.id,
    call: best.shape === 'whot' ? bestCall(state, player, rest, level, memory, random) : undefined,
  };
}

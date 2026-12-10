/**
 * Naija Whot rules.
 *
 * Deck (54): Circles and Triangles 1–5, 7, 8, 10–14; Crosses and Squares 1–3, 5, 7, 10, 11, 13,
 * 14; Stars 1–5, 7, 8; five Whot 20s.
 *
 * Play a card matching the top card's shape or number. A Whot 20 goes on anything and its player
 * calls the shape to follow. Action cards:
 *   1  Hold On       – play again.
 *   2  Pick Two      – the next player picks two, unless they pass it on with another 2.
 *   5  Pick Three    – the same with 5s.
 *   8  Suspension    – the next player misses a turn.
 *   14 General Market – everyone else picks one; play again.
 * No card to play: pick one from the market. Going down to one card needs a "Last card!" call,
 * or you pick two. Empty your hand to win ("Check up!"). If the market runs out, everyone counts
 * When the market runs out, the played cards (all but the top one) are shuffled into a new
 * market. Only if that is not enough does everyone count their cards (stars count double, Whot
 * 20) and the lowest total wins.
 */
import { seeded, shuffle } from '../random';

export type Shape = 'circle' | 'triangle' | 'cross' | 'square' | 'star' | 'whot';
export const SHAPES: Exclude<Shape, 'whot'>[] = ['circle', 'triangle', 'cross', 'square', 'star'];

export interface Card {
  id: string;
  shape: Shape;
  number: number;
}

export interface Player {
  hand: Card[];
  /** Said "Last card!" for the coming play. */
  announced: boolean;
}

export type WhotEvent =
  | { kind: 'play'; player: number; card: Card }
  | { kind: 'holdOn'; player: number }
  | { kind: 'pickTwo'; player: number; total: number }
  | { kind: 'pickThree'; player: number; total: number }
  | { kind: 'suspension'; player: number; skipped: number }
  | { kind: 'generalMarket'; player: number }
  | { kind: 'whot'; player: number; shape: Shape }
  | { kind: 'draw'; player: number; count: number }
  | { kind: 'lastCard'; player: number }
  | { kind: 'forgotLastCard'; player: number }
  | { kind: 'checkUp'; player: number }
  | { kind: 'tender'; player: number; totals: number[] };

export interface WhotState {
  players: Player[];
  market: Card[];
  /** Played cards; the last one is on top. */
  pile: Card[];
  /** Shape called with a Whot 20, in force until the next card. */
  called: Shape | null;
  turn: number;
  /** Cards the current player must pick unless they pass the attack on. */
  pending: { number: 2 | 5; count: number } | null;
  winner: number | null;
  /** Events from the latest move, for callouts and animation. */
  events: WhotEvent[];
  /** Moves made in the whole game. */
  moves: number;
}

export type WhotMove = { type: 'play'; cardId: string; call?: Shape } | { type: 'draw' };

const NUMBERS: Record<Exclude<Shape, 'whot'>, number[]> = {
  circle: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  triangle: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  cross: [1, 2, 3, 5, 7, 10, 11, 13, 14],
  square: [1, 2, 3, 5, 7, 10, 11, 13, 14],
  star: [1, 2, 3, 4, 5, 7, 8],
};

export const HAND_SIZE = 5;
const ACTION_NUMBERS = new Set([1, 2, 5, 8, 14, 20]);

export function fullDeck(): Card[] {
  const cards: Card[] = [];
  for (const shape of SHAPES) for (const number of NUMBERS[shape]) cards.push({ id: `${shape}-${number}`, shape, number });
  for (let i = 0; i < 5; i += 1) cards.push({ id: `whot-20-${i}`, shape: 'whot', number: 20 });
  return cards;
}

export const isAction = (card: Card) => ACTION_NUMBERS.has(card.number);

/** Points a card counts when the market runs out. */
export const cardValue = (card: Card) => (card.shape === 'star' ? card.number * 2 : card.number);

export function newGame(playerCount: number, seed: number): WhotState {
  const random = seeded(seed);
  const deck = shuffle(random, fullDeck());
  const players: Player[] = Array.from({ length: playerCount }, () => ({ hand: deck.splice(0, HAND_SIZE), announced: false }));
  // The starting card is a plain one, so nobody begins under an attack.
  const startIndex = deck.findIndex((card) => !isAction(card));
  const [start] = deck.splice(startIndex, 1);
  return { players, market: deck, pile: [start!], called: null, turn: 0, pending: null, winner: null, events: [], moves: 0 };
}

export const topCard = (state: WhotState) => state.pile[state.pile.length - 1]!;

/** The shape a card must match now. */
export const activeShape = (state: WhotState): Shape => state.called ?? topCard(state).shape;

export function canPlay(state: WhotState, card: Card): boolean {
  if (state.pending) return card.number === state.pending.number && card.shape !== 'whot';
  if (card.shape === 'whot') return true;
  const top = topCard(state);
  if (top.shape === 'whot') return card.shape === state.called;
  return card.shape === top.shape || card.number === top.number;
}

export const playable = (state: WhotState, player: number) => state.players[player]!.hand.filter((card) => canPlay(state, card));

export const nextPlayer = (state: WhotState, from = state.turn, steps = 1) => (from + steps) % state.players.length;

const handTotal = (hand: Card[]) => hand.reduce((sum, card) => sum + cardValue(card), 0);

/** Takes cards from the market, reshuffling the pile into it when empty; false if both ran out. */
function take(players: Player[], market: Card[], pile: Card[], player: number, count: number, salt: number): boolean {
  for (let i = 0; i < count; i += 1) {
    if (market.length === 0 && pile.length > 1) {
      const top = pile.pop()!;
      market.push(...shuffle(seeded(salt * 31 + pile.length), pile));
      pile.length = 0;
      pile.push(top);
    }
    const card = market.shift();
    if (!card) return false;
    players[player]!.hand.push(card);
  }
  players[player]!.announced = false;
  return true;
}

function endByCount(state: WhotState, events: WhotEvent[]): WhotState {
  const totals = state.players.map((player) => handTotal(player.hand));
  let winner = 0;
  totals.forEach((total, index) => {
    if (total < totals[winner]! || (total === totals[winner] && state.players[index]!.hand.length < state.players[winner]!.hand.length)) {
      winner = index;
    }
  });
  return { ...state, winner, events: [...events, { kind: 'tender', player: winner, totals }] };
}

/** "Last card!" for the human player; computer players say it themselves. */
export function announceLastCard(state: WhotState, player: number): WhotState {
  const players = state.players.map((item, index) => (index === player ? { ...item, announced: true } : item));
  return { ...state, players };
}

export function applyMove(state: WhotState, move: WhotMove, options: { autoAnnounce?: boolean } = {}): WhotState {
  if (state.winner !== null) return state;
  const player = state.turn;
  const players = state.players.map((item) => ({ ...item, hand: [...item.hand] }));
  const market = [...state.market];
  const pile = [...state.pile];
  const events: WhotEvent[] = [];
  const base = { ...state, players, market, pile, moves: state.moves + 1 };
  const salt = state.moves + 1;

  if (move.type === 'draw') {
    const count = state.pending?.count ?? 1;
    const complete = take(players, market, pile, player, count, salt);
    events.push({ kind: 'draw', player, count });
    const next = { ...base, pending: null, turn: nextPlayer(state, player), events };
    return complete ? next : endByCount(next, events);
  }

  const hand = players[player]!.hand;
  const index = hand.findIndex((card) => card.id === move.cardId);
  const card = hand[index];
  if (!card || !canPlay(state, card)) return state;
  hand.splice(index, 1);
  pile.push(card);
  const called = card.shape === 'whot' ? (move.call ?? 'circle') : null;
  events.push({ kind: 'play', player, card });
  if (card.shape === 'whot') events.push({ kind: 'whot', player, shape: called! });

  if (hand.length === 0) {
    events.push({ kind: 'checkUp', player });
    return { ...base, pile, called, pending: null, winner: player, events };
  }
  if (hand.length === 1) {
    if (players[player]!.announced || options.autoAnnounce) {
      events.push({ kind: 'lastCard', player });
    } else {
      events.push({ kind: 'forgotLastCard', player });
      if (!take(players, market, pile, player, 2, salt)) return endByCount({ ...base, pile, called, pending: null, events }, events);
    }
  }
  players[player]!.announced = false;

  let turn = nextPlayer(state, player);
  let pending: WhotState['pending'] = null;
  switch (card.number) {
    case 1:
      turn = player;
      events.push({ kind: 'holdOn', player });
      break;
    case 2:
    case 5: {
      const count = (state.pending?.count ?? 0) + (card.number === 2 ? 2 : 3);
      pending = { number: card.number, count };
      events.push(card.number === 2 ? { kind: 'pickTwo', player, total: count } : { kind: 'pickThree', player, total: count });
      break;
    }
    case 8:
      events.push({ kind: 'suspension', player, skipped: turn });
      turn = nextPlayer(state, player, 2);
      break;
    case 14: {
      events.push({ kind: 'generalMarket', player });
      for (let other = 0; other < players.length; other += 1) {
        if (other !== player && !take(players, market, pile, other, 1, salt + other)) {
          return endByCount({ ...base, pile, called, pending: null, events }, events);
        }
      }
      turn = player;
      break;
    }
    default:
      break;
  }
  return { ...base, pile, called, pending, turn, events };
}

/** Everything that has left the market and is visible: the pile. Used by card-counting players. */
export const seenCards = (state: WhotState) => state.pile;

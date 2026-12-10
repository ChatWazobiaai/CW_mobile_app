/**
 * Danfo Run: an endless runner on a three-lane Lagos-style road. Pure game state, no rendering,
 * so it can be simulated in tests. Units: metres; z is distance ahead of the runner, y is height.
 */

export type Lane = -1 | 0 | 1;
export type ObstacleKind = 'danfo' | 'brt' | 'okada' | 'roadblock' | 'stall';
export type PickupKind = 'cowrie' | 'gem' | 'orb' | 'magnet' | 'double' | 'boost' | 'sneakers';
export type PowerKind = 'magnet' | 'double' | 'boost' | 'sneakers';
/** Run on foot, or drive a danfo: the bus cannot duck or ride roofs, and its boost is a nitro burst on the road. */
export type Ride = 'foot' | 'danfo';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  lane: Lane;
  z: number;
  length: number;
  /** Vertical extent the runner can hit. */
  bottom: number;
  top: number;
  /** Vehicles drive toward the runner a little faster than the road moves. */
  speed: number;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  lane: Lane;
  z: number;
  y: number;
  /** Pulled by the magnet: x drifts toward the runner. */
  x: number;
}

export interface Runner {
  /** Lane the runner is heading for, and the smooth x position on the way. */
  lane: Lane;
  x: number;
  y: number;
  vy: number;
  /** Height of whatever the runner stands on: 0 for the road, a roof height on a bus. */
  ground: number;
  slideLeft: number;
  /** Leg animation phase. */
  stride: number;
}

export interface RunEvent {
  kind: 'cowrie' | 'gem' | 'orb' | 'power' | 'crash' | 'roof';
  power?: PowerKind;
}

export interface DanfoState {
  ride: Ride;
  time: number;
  distance: number;
  speed: number;
  score: number;
  cowries: number;
  gems: number;
  orbs: number;
  runner: Runner;
  obstacles: Obstacle[];
  pickups: Pickup[];
  /** Seconds left on each power-up. */
  powers: Record<PowerKind, number>;
  over: boolean;
  nextRowAt: number;
  nextId: number;
}

export const LANE_WIDTH = 1.25;
export const SPAWN_Z = 70;
export const RUNNER_HEIGHT = 1.0;
export const SLIDE_HEIGHT = 0.45;
export const START_SPEED = 10;
export const MAX_SPEED = 24;
export const POWER_SECONDS: Record<PowerKind, number> = { magnet: 10, double: 10, boost: 6, sneakers: 10 };
const GRAVITY = 22;
const JUMP_SPEED = 8.2;
const SNEAKER_JUMP = 10.5;
const BOOST_HEIGHT = 3.2;
const SLIDE_SECONDS = 0.7;
const RUNNER_DEPTH = 0.35;
const LANE_SWITCH_SPEED = 14;
const ORB_BONUS = 50;
const COWRIE_POINTS = 10;
/** The player's danfo: how far its body reaches behind and ahead of the runner's spot, and its height. */
export const BUS_BACK = 0.4;
export const BUS_FRONT = 2.8;
export const BUS_HEIGHT = 1.15;
/** Nitro: how much faster the road goes by. */
const NITRO = 1.45;

const SHAPES: Record<ObstacleKind, { length: number; bottom: number; top: number; speed: number }> = {
  danfo: { length: 4.2, bottom: 0, top: 1.25, speed: 3 },
  brt: { length: 7.5, bottom: 0, top: 1.35, speed: 2 },
  okada: { length: 1.1, bottom: 0, top: 0.85, speed: 4 },
  roadblock: { length: 0.3, bottom: 0, top: 0.6, speed: 0 },
  // A market stall's awning: duck under it.
  stall: { length: 1.2, bottom: 0.62, top: 1.5, speed: 0 },
};

/** Obstacles you can run along the top of. */
export const RIDEABLE: ReadonlySet<ObstacleKind> = new Set(['danfo', 'brt']);

export function newRun(ride: Ride = 'foot'): DanfoState {
  return {
    ride,
    time: 0,
    distance: 0,
    speed: START_SPEED,
    score: 0,
    cowries: 0,
    gems: 0,
    orbs: 0,
    runner: { lane: 0, x: 0, y: 0, vy: 0, ground: 0, slideLeft: 0, stride: 0 },
    obstacles: [],
    pickups: [],
    powers: { magnet: 0, double: 0, boost: 0, sneakers: 0 },
    over: false,
    nextRowAt: 30,
    nextId: 1,
  };
}

export type Move = 'left' | 'right' | 'jump' | 'slide';

/** Applies a swipe. Mutates and returns the state. */
export function steer(state: DanfoState, move: Move): DanfoState {
  if (state.over) return state;
  const runner = state.runner;
  const airborne = runner.y > runner.ground + 0.01;
  if (move === 'left' && runner.lane > -1) runner.lane = (runner.lane - 1) as Lane;
  if (move === 'right' && runner.lane < 1) runner.lane = (runner.lane + 1) as Lane;
  const flying = state.ride === 'foot' && state.powers.boost > 0;
  if (move === 'jump' && !airborne && !flying) {
    runner.vy = state.powers.sneakers > 0 ? SNEAKER_JUMP : JUMP_SPEED;
    runner.slideLeft = 0;
  }
  if (move === 'slide' && state.ride === 'danfo') {
    // A bus cannot duck: a swipe down only brings a hop back down sooner.
    if (airborne) runner.vy = Math.min(runner.vy, -JUMP_SPEED * 1.4);
  } else if (move === 'slide') {
    // In the air, a swipe down drops you fast; on the ground it starts a slide.
    if (airborne) runner.vy = Math.min(runner.vy, -JUMP_SPEED * 1.4);
    runner.slideLeft = SLIDE_SECONDS;
  }
  return state;
}

const laneX = (lane: Lane) => lane * LANE_WIDTH;

function spawnRow(state: DanfoState, random: () => number): void {
  const z = SPAWN_Z;
  const lanes: Lane[] = [-1, 0, 1];
  const level = Math.min(1, state.distance / 2500);
  // Up to two lanes blocked, so there is always a way through.
  const blocked = random() < 0.35 + level * 0.35 ? 2 : 1;
  const order = [...lanes].sort(() => random() - 0.5);
  const driving = state.ride === 'danfo';
  // Stalls are ducked under and buses are ridden on top of: on foot only.
  const kinds: ObstacleKind[] = driving ? ['danfo', 'brt', 'okada', 'roadblock'] : ['danfo', 'brt', 'okada', 'roadblock', 'stall'];
  const blockedLanes = order.slice(0, blocked);
  for (const lane of blockedLanes) {
    const kind = kinds[Math.floor(random() * kinds.length)]!;
    const shape = SHAPES[kind];
    state.obstacles.push({ id: state.nextId++, kind, lane, z, ...shape });
    // Reward roof running: a line of cowries along the top of buses.
    if (!driving && RIDEABLE.has(kind) && random() < 0.6) {
      for (let i = 0; i < Math.floor(shape.length / 1.4); i += 1) {
        state.pickups.push({ id: state.nextId++, kind: 'cowrie', lane, z: z + 0.6 + i * 1.4, y: shape.top + 0.35, x: laneX(lane) });
      }
    }
    // An arc of cowries over things you jump.
    if ((kind === 'roadblock' || kind === 'okada') && random() < 0.5) {
      for (let i = -2; i <= 2; i += 1) {
        state.pickups.push({ id: state.nextId++, kind: 'cowrie', lane, z: z + i * 1.2, y: 1.4 - Math.abs(i) * 0.3, x: laneX(lane) });
      }
    }
  }
  const free = order.slice(blocked);
  const lane = free[Math.floor(random() * free.length)]!;
  const roll = random();
  const special: PickupKind | null =
    roll < 0.04 ? 'orb' : roll < 0.07 ? 'gem' : roll < 0.1 ? 'magnet' : roll < 0.12 ? 'double' : roll < 0.135 ? 'boost' : roll < 0.155 && !driving ? 'sneakers' : null;
  if (special) state.pickups.push({ id: state.nextId++, kind: special, lane, z: z + 3, y: 0.6, x: laneX(lane) });
  else {
    const count = 4 + Math.floor(random() * 5);
    for (let i = 0; i < count; i += 1) state.pickups.push({ id: state.nextId++, kind: 'cowrie', lane, z: z + i * 1.6, y: 0.45, x: laneX(lane) });
  }
  // Rows come closer together as the game goes on, but always leave room to land one jump before the next row.
  state.nextRowAt = state.distance + Math.max(24 - level * 9, state.speed * 1.05) + random() * 8;
}

/** The roof the runner is over, if any. */
function roofUnder(state: DanfoState): Obstacle | null {
  if (state.ride === 'danfo') return null;
  const runner = state.runner;
  for (const obstacle of state.obstacles) {
    if (!RIDEABLE.has(obstacle.kind)) continue;
    if (Math.abs(laneX(obstacle.lane) - runner.x) > LANE_WIDTH * 0.5) continue;
    if (obstacle.z - RUNNER_DEPTH <= 0 && obstacle.z + obstacle.length + RUNNER_DEPTH >= 0) return obstacle;
  }
  return null;
}

/** Advances the run by `dt` seconds. Mutates and returns the state with what happened this step. */
export function step(state: DanfoState, dt: number, random: () => number = Math.random): { state: DanfoState; events: RunEvent[] } {
  const events: RunEvent[] = [];
  if (state.over) return { state, events };
  const runner = state.runner;
  state.time += dt;
  state.speed = Math.min(MAX_SPEED, START_SPEED + state.time * 0.22);
  const driving = state.ride === 'danfo';
  const nitro = driving && state.powers.boost > 0;
  const travelled = state.speed * (nitro ? NITRO : 1) * dt;
  state.distance += travelled;
  const double = state.powers.double > 0 ? 2 : 1;
  state.score += travelled * double;
  for (const power of Object.keys(state.powers) as PowerKind[]) state.powers[power] = Math.max(0, state.powers[power] - dt);

  // Sideways: glide toward the target lane.
  const targetX = laneX(runner.lane);
  const dx = targetX - runner.x;
  runner.x += Math.sign(dx) * Math.min(Math.abs(dx), LANE_SWITCH_SPEED * dt);
  runner.stride = (runner.stride + dt * state.speed * 0.9) % (Math.PI * 2);
  runner.slideLeft = Math.max(0, runner.slideLeft - dt);

  // World moves toward the runner.
  for (const obstacle of state.obstacles) obstacle.z -= travelled + obstacle.speed * dt;
  for (const pickup of state.pickups) pickup.z -= travelled;
  state.obstacles = state.obstacles.filter((obstacle) => obstacle.z + obstacle.length > -6);
  state.pickups = state.pickups.filter((pickup) => pickup.z > -3);
  if (state.distance >= state.nextRowAt) spawnRow(state, random);

  // Up and down: the boost flies above everything; otherwise jump physics onto the road or a roof.
  if (state.powers.boost > 0 && !driving) {
    runner.y += (BOOST_HEIGHT - runner.y) * Math.min(1, dt * 6);
    runner.vy = 0;
    runner.ground = 0;
  } else {
    const roof = roofUnder(state);
    const roofTop = roof ? roof.top : 0;
    runner.vy -= GRAVITY * dt;
    runner.y += runner.vy * dt;
    // Land on the roof only from above; walking into the front is a crash, checked below.
    const floor = roof && runner.y >= roofTop - 0.25 ? roofTop : 0;
    if (runner.y <= floor) {
      if (floor > 0 && runner.ground === 0) events.push({ kind: 'roof' });
      runner.y = floor;
      runner.vy = 0;
    }
    runner.ground = floor;
  }

  // Crashes.
  const height = driving ? BUS_HEIGHT : runner.slideLeft > 0 && runner.y <= runner.ground + 0.05 ? SLIDE_HEIGHT : RUNNER_HEIGHT;
  // The stretch of road the player takes up: a runner is short, a danfo is a bus length.
  const back = driving ? -BUS_BACK : -RUNNER_DEPTH;
  const front = driving ? BUS_FRONT : RUNNER_DEPTH;
  if (state.powers.boost <= 0) {
    for (const obstacle of state.obstacles) {
      // Forgiving sideways: brushing a vehicle while changing lanes is not a crash.
      if (Math.abs(laneX(obstacle.lane) - runner.x) > LANE_WIDTH * 0.45) continue;
      if (obstacle.z > front || obstacle.z + obstacle.length < back) continue;
      const standingOnIt = RIDEABLE.has(obstacle.kind) && runner.y >= obstacle.top - 0.01;
      if (standingOnIt) continue;
      if (runner.y < obstacle.top && runner.y + height > obstacle.bottom) {
        state.over = true;
        events.push({ kind: 'crash' });
        return { state, events };
      }
    }
  }

  // Pickups, pulled in by the magnet.
  const reach = state.powers.magnet > 0 ? 3.2 : driving ? 0.8 : 0.7;
  state.pickups = state.pickups.filter((pickup) => {
    if (state.powers.magnet > 0 && pickup.kind === 'cowrie' && pickup.z < 12 + front && pickup.z > back - 1) {
      pickup.x += (runner.x - pickup.x) * Math.min(1, dt * 8);
      pickup.y += (runner.y + 0.5 - pickup.y) * Math.min(1, dt * 8);
    }
    const near =
      pickup.z > back - 0.45 &&
      pickup.z < front + 0.45 &&
      Math.abs(pickup.x - runner.x) < (pickup.kind === 'cowrie' ? reach : 0.7) &&
      pickup.y > runner.y - 0.4 &&
      pickup.y < runner.y + height + 0.6;
    if (!near) return true;
    if (pickup.kind === 'cowrie') {
      state.cowries += 1;
      state.score += COWRIE_POINTS * double;
      events.push({ kind: 'cowrie' });
    } else if (pickup.kind === 'gem') {
      state.gems += 1;
      state.score += 100 * double;
      events.push({ kind: 'gem' });
    } else if (pickup.kind === 'orb') {
      state.orbs += 1;
      state.score += ORB_BONUS * double;
      events.push({ kind: 'orb' });
    } else {
      state.powers[pickup.kind] = POWER_SECONDS[pickup.kind];
      events.push({ kind: 'power', power: pickup.kind });
    }
    return false;
  });

  return { state, events };
}

/** Whole points, as shown. */
export const shownScore = (state: DanfoState) => Math.floor(state.score);

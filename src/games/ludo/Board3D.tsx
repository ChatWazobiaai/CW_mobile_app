import { memo, useMemo } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { COLORS, HOME, STAR_SQUARES, TRACK, cellOf, type LudoColor, type LudoState } from './engine';

export const LUDO_COLORS: Record<LudoColor, { base: string; light: string; dark: string }> = {
  red: { base: '#E53935', light: '#FF8A80', dark: '#8E1B17' },
  green: { base: '#2E9E4F', light: '#7EE2A0', dark: '#145A2A' },
  yellow: { base: '#F9C80E', light: '#FFF0A0', dark: '#9C7A00' },
  blue: { base: '#1E7BE0', light: '#8FC4FF', dark: '#0D3F7A' },
};

/** How far the board leans back. Tokens lean forward by the same angle so they stand upright. */
export const TILT = 40;
const CELLS = 15;
const BOARD_CREAM = '#FFF8EC';

const START_CELL: Record<LudoColor, [number, number]> = { red: [1, 6], green: [8, 1], yellow: [13, 8], blue: [6, 13] };
const HOME_COLUMN: Record<LudoColor, [number, number][]> = {
  red: [1, 2, 3, 4, 5].map((c) => [c, 7]),
  green: [1, 2, 3, 4, 5].map((r) => [7, r]),
  yellow: [13, 12, 11, 10, 9].map((c) => [c, 7]),
  blue: [13, 12, 11, 10, 9].map((r) => [7, r]),
};
const YARD_ORIGIN: Record<LudoColor, [number, number]> = { red: [0, 0], green: [9, 0], yellow: [9, 9], blue: [0, 9] };

function starPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${cx + Math.cos(a) * radius},${cy + Math.sin(a) * radius}`;
  }).join(' ');
}

/** The printed board, drawn once per size. */
const BoardArt = memo(function BoardArt({ size }: { size: number }) {
  const c = size / CELLS;
  return (
    <Svg width={size} height={size}>
      <Defs>
        {COLORS.map((color) => (
          <LinearGradient key={color} id={`yard-${color}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={LUDO_COLORS[color].light} />
            <Stop offset="0.35" stopColor={LUDO_COLORS[color].base} />
            <Stop offset="1" stopColor={LUDO_COLORS[color].dark} />
          </LinearGradient>
        ))}
      </Defs>
      <Rect width={size} height={size} rx={c * 0.5} fill={BOARD_CREAM} />
      {/* Track squares */}
      {TRACK.map(([x, y], index) => (
        <Rect key={index} x={x * c + 0.5} y={y * c + 0.5} width={c - 1} height={c - 1} rx={c * 0.12} fill="#FFFFFF" stroke="#D9CBB5" strokeWidth={0.8} />
      ))}
      {COLORS.map((color) => {
        const [yx, yy] = YARD_ORIGIN[color];
        const [sx, sy] = START_CELL[color];
        return (
          <G key={color}>
            {/* Yard */}
            <Rect x={yx * c + c * 0.15} y={yy * c + c * 0.15} width={c * 5.7} height={c * 5.7} rx={c * 0.6} fill={`url(#yard-${color})`} />
            <Rect x={yx * c + c * 0.9} y={yy * c + c * 0.9} width={c * 4.2} height={c * 4.2} rx={c * 0.5} fill={BOARD_CREAM} />
            {[
              [1.5, 1.5],
              [3.5, 1.5],
              [1.5, 3.5],
              [3.5, 3.5],
            ].map(([ox, oy], i) => (
              <Circle key={i} cx={(yx + ox!) * c} cy={(yy + oy!) * c} r={c * 0.62} fill={LUDO_COLORS[color].base} opacity={0.25} />
            ))}
            {/* Start square and home column */}
            <Rect x={sx * c + 0.5} y={sy * c + 0.5} width={c - 1} height={c - 1} rx={c * 0.12} fill={LUDO_COLORS[color].base} />
            {HOME_COLUMN[color].map(([hx, hy], i) => (
              <Rect key={i} x={hx! * c + 0.5} y={hy! * c + 0.5} width={c - 1} height={c - 1} rx={c * 0.12} fill={LUDO_COLORS[color].base} opacity={0.85} />
            ))}
          </G>
        );
      })}
      {/* Raised safe stars: a dark copy offset below reads as height once the board tilts. */}
      {[...STAR_SQUARES].map((index) => {
        const [x, y] = TRACK[index]!;
        const cx = (x + 0.5) * c;
        const cy = (y + 0.5) * c;
        return (
          <G key={index}>
            <Polygon points={starPoints(cx, cy + c * 0.09, c * 0.4)} fill="#8C6A2B" />
            <Polygon points={starPoints(cx, cy, c * 0.4)} fill="#F2B705" stroke="#B8860B" strokeWidth={0.8} />
          </G>
        );
      })}
      {/* Centre: four triangles meeting in the middle */}
      <Polygon points={`${6 * c},${6 * c} ${7.5 * c},${7.5 * c} ${6 * c},${9 * c}`} fill={LUDO_COLORS.red.base} />
      <Polygon points={`${6 * c},${6 * c} ${9 * c},${6 * c} ${7.5 * c},${7.5 * c}`} fill={LUDO_COLORS.green.base} />
      <Polygon points={`${9 * c},${6 * c} ${9 * c},${9 * c} ${7.5 * c},${7.5 * c}`} fill={LUDO_COLORS.yellow.base} />
      <Polygon points={`${6 * c},${9 * c} ${7.5 * c},${7.5 * c} ${9 * c},${9 * c}`} fill={LUDO_COLORS.blue.base} />
      <Circle cx={7.5 * c} cy={7.5 * c} r={c * 0.45} fill={BOARD_CREAM} />
      <Path d={`M${7.5 * c - c * 0.22} ${7.5 * c} L${7.5 * c} ${7.5 * c - c * 0.22} L${7.5 * c + c * 0.22} ${7.5 * c} L${7.5 * c} ${7.5 * c + c * 0.22} Z`} fill="#F2B705" />
    </Svg>
  );
});

/** A glossy pawn standing on its base. */
export const Pawn = memo(function Pawn({ color, width }: { color: LudoColor; width: number }) {
  const h = width * 1.35;
  const tone = LUDO_COLORS[color];
  const id = `pawn-${color}`;
  return (
    <Svg width={width} height={h}>
      <Defs>
        <RadialGradient id={`${id}-body`} cx="35%" cy="30%" r="80%">
          <Stop offset="0" stopColor={tone.light} />
          <Stop offset="0.45" stopColor={tone.base} />
          <Stop offset="1" stopColor={tone.dark} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={width / 2} cy={h * 0.9} rx={width * 0.44} ry={h * 0.08} fill="#00000040" />
      <Ellipse cx={width / 2} cy={h * 0.84} rx={width * 0.42} ry={h * 0.09} fill={tone.dark} />
      <Path
        d={`M${width * 0.12} ${h * 0.84} C${width * 0.2} ${h * 0.6} ${width * 0.34} ${h * 0.5} ${width * 0.38} ${h * 0.38} L${width * 0.62} ${h * 0.38} C${width * 0.66} ${h * 0.5} ${width * 0.8} ${h * 0.6} ${width * 0.88} ${h * 0.84} Z`}
        fill={`url(#${id}-body)`}
      />
      <Circle cx={width / 2} cy={h * 0.28} r={width * 0.23} fill={`url(#${id}-body)`} />
      <Ellipse cx={width * 0.42} cy={h * 0.21} rx={width * 0.08} ry={width * 0.05} fill="#FFFFFF" opacity={0.8} />
      <Ellipse cx={width * 0.33} cy={h * 0.62} rx={width * 0.05} ry={h * 0.1} fill="#FFFFFF" opacity={0.35} />
    </Svg>
  );
});

export interface MovingToken {
  color: LudoColor;
  player: number;
  token: number;
  x: Animated.Value;
  y: Animated.Value;
  hop: Animated.Value;
}

export interface Burst {
  x: number;
  y: number;
  progress: Animated.Value;
}

interface Board3DProps {
  state: LudoState;
  size: number;
  /** Tokens the current player may move: "player:token". */
  movable: Set<string>;
  onTokenPress: (player: number, token: number) => void;
  moving: MovingToken | null;
  burst: Burst | null;
}

/** The board seen from the player's chair: tilted back, tokens standing up, stars raised. */
export function Board3D({ state, size, movable, onTokenPress, moving, burst }: Board3DProps) {
  const c = size / CELLS;
  const pawnW = c * 0.92;
  const pawnH = pawnW * 1.35;

  // Tokens sharing a cell are nudged apart so each can be seen and tapped.
  const placed = useMemo(() => {
    const byCell = new Map<string, number>();
    const list: { player: number; token: number; color: LudoColor; x: number; y: number; offset: number; count: number }[] = [];
    state.players.forEach((player, p) => {
      player.tokens.forEach((progress, token) => {
        if (moving && moving.player === p && moving.token === token) return;
        const [x, y] = cellOf(player.color, progress, token);
        const key = progress >= HOME ? `home-${player.color}` : `${x.toFixed(2)},${y.toFixed(2)}`;
        const offset = byCell.get(key) ?? 0;
        byCell.set(key, offset + 1);
        list.push({ player: p, token, color: player.color, x, y, offset, count: 0 });
      });
    });
    return list
      .map((item) => {
        const key = state.players[item.player]!.tokens[item.token]! >= HOME ? `home-${item.color}` : `${item.x.toFixed(2)},${item.y.toFixed(2)}`;
        return { ...item, count: byCell.get(key) ?? 1 };
      })
      .sort((a, b) => a.y - b.y); // farther rows first, nearer tokens drawn on top
  }, [state, moving]);

  return (
    <View style={{ width: size, height: size * 0.86, alignItems: 'center' }}>
      <View style={{ width: size, height: size, transform: [{ perspective: size * 2.4 }, { rotateX: `${TILT}deg` }, { scale: 0.98 }], marginTop: -size * 0.07 }}>
        <View style={[styles.edge, { width: size, height: size, borderRadius: c * 0.5, top: c * 0.25 }]} />
        <BoardArt size={size} />
        {burst ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.burst,
              {
                width: c * 2,
                height: c * 2,
                borderRadius: c,
                left: (burst.x + 0.5) * c - c,
                top: (burst.y + 0.5) * c - c,
                opacity: burst.progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
                transform: [{ scale: burst.progress.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.2] }) }],
              },
            ]}
          />
        ) : null}
        {placed.map((item) => {
          const shrink = item.count > 1 ? 0.78 : 1;
          const spread = item.count > 1 ? (item.offset - (item.count - 1) / 2) * c * 0.28 : 0;
          const active = movable.has(`${item.player}:${item.token}`);
          return (
            <Pressable
              key={`${item.player}-${item.token}`}
              accessibilityRole="button"
              accessibilityLabel={`${item.color} ${item.token + 1}`}
              disabled={!active}
              onPress={() => onTokenPress(item.player, item.token)}
              hitSlop={6}
              style={{
                position: 'absolute',
                left: (item.x + 0.5) * c - pawnW / 2 + spread,
                top: (item.y + 0.5) * c - pawnH * 0.88,
                width: pawnW,
                height: pawnH,
                transformOrigin: 'bottom',
                transform: [{ rotateX: `-${TILT}deg` }, { scale: shrink }],
              }}
            >
              {active ? <View style={[styles.ring, { width: pawnW * 1.1, height: pawnW * 0.5, left: -pawnW * 0.05, top: pawnH * 0.72 }]} /> : null}
              <Pawn color={item.color} width={pawnW} />
            </Pressable>
          );
        })}
        {moving ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              // Moved by transforms, not left/top, so the hop runs on the native thread.
              left: 0,
              top: 0,
              width: pawnW,
              height: pawnH,
              transformOrigin: 'bottom',
              transform: [
                { translateX: Animated.add(Animated.multiply(Animated.add(moving.x, 0.5), c), -pawnW / 2) },
                { translateY: Animated.add(Animated.multiply(Animated.add(moving.y, 0.5), c), -pawnH * 0.88) },
                { rotateX: `-${TILT}deg` },
                { translateY: moving.hop.interpolate({ inputRange: [0, 1], outputRange: [0, -c * 0.9] }) },
                { scale: moving.hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
              ],
            }}
          >
            <Pawn color={moving.color} width={pawnW} />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute', left: 0, backgroundColor: '#6B4220' },
  burst: { position: 'absolute', borderWidth: 4, borderColor: '#F2B705' },
  ring: { position: 'absolute', borderRadius: 999, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: '#FFFFFF33' },
});

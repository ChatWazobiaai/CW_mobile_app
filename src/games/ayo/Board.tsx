import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { fontFamily } from '@/theme';

import { gameColors } from '../theme';
import type { Player } from './rules';

/** Seeds drawn in one pit before the rest are left to the number beside it. */
const MAX_DRAWN = 16;

interface BoardProps {
  width: number;
  pits: number[];
  /** Whose row sits nearest the player (the bottom row). */
  me: Player;
  /** Pits the player may tap now. */
  playable: number[];
  /** The pit seeds are being dropped into, or the pit being sown from. */
  active: number | null;
  /** Pits whose seeds are being taken. */
  taking: number[];
  onPit: (pit: number) => void;
  pitLabel: (pit: number, seeds: number) => string;
}

/** Where each pit sits: the near row runs left to right, the far row right to left (anticlockwise sowing). */
export function pitLayout(me: Player) {
  const them: Player = me === 0 ? 1 : 0;
  const bottom = Array.from({ length: 6 }, (_, i) => me * 6 + i);
  const top = Array.from({ length: 6 }, (_, i) => them * 6 + (5 - i));
  return { top, bottom };
}

/** Golden-angle spiral, so any number of seeds settles into a natural heap. */
function seedSpots(count: number, radius: number): { x: number; y: number; r: number }[] {
  const drawn = Math.min(count, MAX_DRAWN);
  return Array.from({ length: drawn }, (_, i) => {
    const distance = drawn === 1 ? 0 : Math.sqrt((i + 0.5) / drawn) * radius;
    const angle = i * 2.39996 + count * 0.7;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, r: (i * 37 + count * 11) % 360 };
  });
}

/** A carved wooden ayo board, lit from above, with real-looking seeds in each pit. */
export const AyoBoard = memo(function AyoBoard({ width, pits, me, playable, active, taking, onPit, pitLabel }: BoardProps) {
  const { top, bottom } = pitLayout(me);
  const pitSize = width / 7.1;
  const gap = (width - pitSize * 6) / 7;
  const label = 20;
  const rowGap = pitSize * 0.32;
  const height = label * 2 + pitSize * 2 + rowGap + gap * 1.2;
  const thickness = 12;
  const cx = (col: number) => gap + pitSize / 2 + col * (pitSize + gap);
  const topY = label + gap * 0.6 + pitSize / 2;
  const bottomY = topY + pitSize + rowGap;
  const seed = pitSize * 0.105;

  const renderPit = (pit: number, col: number, y: number, labelY: number) => {
    const x = cx(col);
    const count = pits[pit] ?? 0;
    const isActive = active === pit;
    const isTaking = taking.includes(pit);
    return (
      <G key={pit}>
        <Circle cx={x} cy={y + 2.5} r={pitSize / 2} fill={gameColors.woodLight} opacity={0.55} />
        <Circle cx={x} cy={y} r={pitSize / 2} fill="url(#pit)" />
        {seedSpots(count, pitSize * 0.25).map((spot, i) => (
          <G key={i} transform={`translate(${x + spot.x} ${y + spot.y}) rotate(${spot.r})`}>
            <Ellipse cx={0} cy={0} rx={seed * 1.05} ry={seed * 0.82} fill="url(#seed)" />
            <Ellipse cx={-seed * 0.3} cy={-seed * 0.28} rx={seed * 0.32} ry={seed * 0.2} fill="#FFFFFF" opacity={0.35} />
          </G>
        ))}
        {isActive ? <Circle cx={x} cy={y} r={pitSize / 2 - 1.5} stroke={gameColors.gold} strokeWidth={3} fill="none" /> : null}
        {isTaking ? <Circle cx={x} cy={y} r={pitSize / 2 - 1.5} stroke={gameColors.red} strokeWidth={3} fill="#E4572E33" /> : null}
        <SvgText
          x={x}
          y={labelY}
          fill={isTaking ? gameColors.red : gameColors.cream}
          fontSize={13}
          fontFamily={fontFamily.bold}
          fontWeight="700"
          textAnchor="middle"
        >
          {count}
        </SvgText>
      </G>
    );
  };

  return (
    <View style={{ width, height: height + thickness }}>
      <Svg width={width} height={height + thickness}>
        <Defs>
          <LinearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gameColors.woodLight} />
            <Stop offset="0.55" stopColor={gameColors.wood} />
            <Stop offset="1" stopColor={gameColors.woodDark} />
          </LinearGradient>
          <LinearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gameColors.woodDark} />
            <Stop offset="1" stopColor="#2A1607" />
          </LinearGradient>
          <RadialGradient id="pit" cx="50%" cy="38%" r="62%">
            <Stop offset="0" stopColor="#1A0E05" />
            <Stop offset="0.7" stopColor={gameColors.pit} />
            <Stop offset="1" stopColor={gameColors.pitRim} />
          </RadialGradient>
          <RadialGradient id="seed" cx="38%" cy="35%" r="70%">
            <Stop offset="0" stopColor={gameColors.seedLight} />
            <Stop offset="1" stopColor={gameColors.seed} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={thickness} width={width} height={height} rx={26} fill="url(#edge)" />
        <Rect x={0} y={0} width={width} height={height} rx={26} fill="url(#wood)" />
        {/* Wood grain */}
        {[0.22, 0.41, 0.63, 0.8].map((at, i) => (
          <Path
            key={at}
            d={`M 18 ${height * at} C ${width * 0.3} ${height * at - 6 + i * 3}, ${width * 0.7} ${height * at + 7 - i * 2}, ${width - 18} ${height * at - 2}`}
            stroke={gameColors.woodDark}
            strokeWidth={1}
            opacity={0.35}
            fill="none"
          />
        ))}
        <Rect x={10} y={topY + pitSize / 2 + rowGap / 2 - 1} width={width - 20} height={2} rx={1} fill={gameColors.woodDark} opacity={0.6} />
        {top.map((pit, col) => renderPit(pit, col, topY, label - 4))}
        {bottom.map((pit, col) => renderPit(pit, col, bottomY, height - 7))}
      </Svg>
      {[...top.map((pit, col) => ({ pit, col, y: topY })), ...bottom.map((pit, col) => ({ pit, col, y: bottomY }))].map(({ pit, col, y }) => {
        const enabled = playable.includes(pit);
        return (
          <Pressable
            key={pit}
            accessibilityRole="button"
            accessibilityLabel={pitLabel(pit, pits[pit] ?? 0)}
            accessibilityState={{ disabled: !enabled }}
            disabled={!enabled}
            onPress={() => onPit(pit)}
            style={({ pressed }) => [
              styles.hit,
              { left: cx(col) - pitSize / 2, top: y - pitSize / 2, width: pitSize, height: pitSize, borderRadius: pitSize / 2 },
              enabled ? styles.playable : null,
              pressed ? styles.pressed : null,
            ]}
          />
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  hit: { position: 'absolute' },
  playable: { borderWidth: 2, borderColor: '#F6EAD755' },
  pressed: { backgroundColor: '#F2B70533' },
});

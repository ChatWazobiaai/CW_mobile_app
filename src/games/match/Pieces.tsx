import { memo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Special } from './engine';

/** Item names, in kind order, for screen readers and goal labels. */
export const PIECE_KEYS = ['cowrie', 'leaf', 'chalk', 'kola', 'bead', 'calabash'] as const;

/** Body colours per kind: light, mid and dark, for the rounded "3D" shading. */
const SHADES: [string, string, string][] = [
  ['#FFFDF6', '#EADFC8', '#B9A684'], // cowrie
  ['#B6F28A', '#3FA34D', '#1E5E2A'], // leaf
  ['#FFFFFF', '#E6E3DC', '#AFAAA0'], // nzu chalk
  ['#F7A6A0', '#C2413B', '#7A1D1A'], // kola nut
  ['#FFB38A', '#E4572E', '#9B2A10'], // coral bead
  ['#F5D08A', '#C78A3B', '#7A4E1B'], // calabash
];
const GOLD: [string, string, string] = ['#FFF4B8', '#F2B705', '#9A6A00'];

function Shading({ id, shades }: { id: string; shades: [string, string, string] }) {
  return (
    <Defs>
      <RadialGradient id={`${id}-body`} cx="38%" cy="32%" r="75%">
        <Stop offset="0" stopColor={shades[0]} />
        <Stop offset="0.55" stopColor={shades[1]} />
        <Stop offset="1" stopColor={shades[2]} />
      </RadialGradient>
      <LinearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.85} />
        <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
      </LinearGradient>
    </Defs>
  );
}

/** One item drawn in a 100x100 box. */
function Body({ kind, id, gold }: { kind: number; id: string; gold: boolean }) {
  const fill = `url(#${id}-body)`;
  const shine = `url(#${id}-shine)`;
  const dark = (gold ? GOLD : SHADES[kind]!)[2];
  switch (gold ? 0 : kind) {
    case 0: // cowrie shell, seen from its toothed side
      return (
        <G>
          <Ellipse cx={50} cy={52} rx={30} ry={40} fill={fill} />
          <Path d="M50 18 C 44 34, 56 46, 48 58 C 42 68, 54 76, 50 88" stroke={dark} strokeWidth={5} fill="none" strokeLinecap="round" />
          {[30, 40, 50, 60, 70, 78].map((y) => (
            <Path key={y} d={`M${y % 20 === 0 ? 40 : 42} ${y} L 47 ${y}`} stroke={dark} strokeWidth={2.5} strokeLinecap="round" />
          ))}
          {[34, 44, 54, 64, 74].map((y) => (
            <Path key={y} d={`M53 ${y} L 59 ${y}`} stroke={dark} strokeWidth={2.5} strokeLinecap="round" />
          ))}
          <Ellipse cx={38} cy={30} rx={10} ry={6} fill={shine} />
        </G>
      );
    case 1: // leaf
      return (
        <G>
          <Path d="M50 10 C 82 26, 86 62, 50 92 C 14 62, 18 26, 50 10 Z" fill={fill} />
          <Path d="M50 18 L 50 86" stroke={dark} strokeWidth={3.5} strokeLinecap="round" />
          {[34, 48, 62].map((y) => (
            <G key={y}>
              <Path d={`M50 ${y} L 34 ${y - 10}`} stroke={dark} strokeWidth={2.5} strokeLinecap="round" />
              <Path d={`M50 ${y} L 66 ${y - 10}`} stroke={dark} strokeWidth={2.5} strokeLinecap="round" />
            </G>
          ))}
          <Ellipse cx={40} cy={30} rx={8} ry={5} fill={shine} />
        </G>
      );
    case 2: // nzu chalk lump
      return (
        <G>
          <Path d="M24 30 C 30 16, 70 14, 78 30 C 88 48, 84 76, 66 84 C 48 90, 22 84, 18 64 C 14 50, 18 40, 24 30 Z" fill={fill} />
          {[
            [38, 40],
            [60, 36],
            [50, 58],
            [34, 66],
            [66, 64],
          ].map(([x, y]) => (
            <Circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} fill={dark} opacity={0.55} />
          ))}
          <Ellipse cx={40} cy={28} rx={12} ry={5} fill={shine} />
        </G>
      );
    case 3: // kola nut, two lobes
      return (
        <G>
          <Ellipse cx={50} cy={52} rx={34} ry={36} fill={fill} />
          <Path d="M50 18 C 42 40, 58 62, 50 88" stroke={dark} strokeWidth={4} fill="none" strokeLinecap="round" />
          <Ellipse cx={36} cy={34} rx={9} ry={6} fill={shine} />
        </G>
      );
    case 4: // coral bead with its string hole
      return (
        <G>
          <Circle cx={50} cy={50} r={36} fill={fill} />
          <Ellipse cx={50} cy={50} rx={9} ry={9} fill={dark} />
          <Ellipse cx={36} cy={32} rx={11} ry={7} fill={shine} />
        </G>
      );
    default: // calabash gourd with a carved band
      return (
        <G>
          <Circle cx={50} cy={60} r={30} fill={fill} />
          <Circle cx={50} cy={28} r={15} fill={fill} />
          <Rect x={46} y={8} width={8} height={10} rx={3} fill={dark} />
          <Path d="M24 60 Q 50 70, 76 60" stroke={dark} strokeWidth={3} fill="none" />
          <Path d="M28 70 L 34 64 L 40 70 L 46 64 L 52 70 L 58 64 L 64 70 L 70 64" stroke={dark} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
          <Ellipse cx={40} cy={46} rx={9} ry={5} fill={shine} />
        </G>
      );
  }
}

/** Marks drawn over a special piece. */
function SpecialMark({ special }: { special: Special }) {
  if (special === 'row')
    return (
      <G>
        <Rect x={4} y={44} width={92} height={12} rx={6} fill="#FFFFFF" opacity={0.85} />
        <Path d="M10 50 L 2 50 M 90 50 L 98 50" stroke="#111111" strokeWidth={3} strokeLinecap="round" />
      </G>
    );
  if (special === 'column')
    return (
      <G>
        <Rect x={44} y={4} width={12} height={92} rx={6} fill="#FFFFFF" opacity={0.85} />
        <Path d="M50 10 L 50 2 M 50 90 L 50 98" stroke="#111111" strokeWidth={3} strokeLinecap="round" />
      </G>
    );
  if (special === 'burst')
    return (
      <G>
        <Circle cx={50} cy={50} r={44} stroke="#FFFFFF" strokeWidth={5} fill="none" strokeDasharray="10 8" />
        <Circle cx={50} cy={50} r={10} fill="#FFFFFF" opacity={0.9} />
      </G>
    );
  return null;
}

interface PieceArtProps {
  kind: number;
  special: Special;
  size: number;
}

/** A market item. A golden cowrie (`star`) looks the same whatever its kind. */
export const PieceArt = memo(function PieceArt({ kind, special, size }: PieceArtProps) {
  const gold = special === 'star';
  const id = gold ? 'gold' : `k${kind}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Shading id={id} shades={gold ? GOLD : SHADES[kind]!} />
      <Body kind={kind} id={id} gold={gold} />
      {gold ? <Circle cx={50} cy={50} r={46} stroke="#FFF4B8" strokeWidth={3} fill="none" opacity={0.9} /> : null}
      <SpecialMark special={special} />
    </Svg>
  );
});

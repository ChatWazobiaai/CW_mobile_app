import { memo } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Rect, Stop } from 'react-native-svg';

import { gameColors } from '../theme';

/** Building outlines along the skyline: [x share, width share, height share]. */
const TOWERS: [number, number, number][] = [
  [0.0, 0.07, 0.34],
  [0.06, 0.05, 0.5],
  [0.12, 0.08, 0.42],
  [0.21, 0.04, 0.66],
  [0.26, 0.09, 0.38],
  [0.36, 0.05, 0.56],
  [0.42, 0.07, 0.3],
  [0.62, 0.06, 0.46],
  [0.69, 0.04, 0.72],
  [0.74, 0.08, 0.4],
  [0.83, 0.05, 0.58],
  [0.89, 0.11, 0.36],
];

/**
 * Sunset over the lagoon: the island skyline, the long bridge and an ayo board waiting on the jetty.
 * Drawn, not photographed, so it stays sharp at any size.
 */
export const LagosScene = memo(function LagosScene({ width, height }: { width: number; height: number }) {
  const horizon = height * 0.62;
  const boardW = width * 0.4;
  const boardH = height * 0.2;
  const boardX = width * 0.52;
  const boardY = height - boardH - height * 0.07;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gameColors.sky3} />
          <Stop offset="0.55" stopColor={gameColors.sky2} />
          <Stop offset="1" stopColor={gameColors.sky1} />
        </LinearGradient>
        <LinearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gameColors.sky2} stopOpacity={0.55} />
          <Stop offset="1" stopColor={gameColors.lagoon} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={horizon} fill="url(#sky)" />
      <Circle cx={width * 0.52} cy={horizon - height * 0.02} r={height * 0.17} fill={gameColors.gold} opacity={0.9} />
      {TOWERS.map(([x, w, h], i) => (
        <G key={i}>
          <Rect x={x * width} y={horizon - h * horizon} width={w * width} height={h * horizon} fill="#24122B" />
          {Array.from({ length: Math.floor(h * 6) }, (_, row) => (
            <Rect
              key={row}
              x={x * width + w * width * 0.3}
              y={horizon - h * horizon + 6 + row * 7}
              width={w * width * 0.4}
              height={2}
              fill={gameColors.gold}
              opacity={(row + i) % 3 === 0 ? 0.65 : 0.18}
            />
          ))}
        </G>
      ))}
      <Rect x={0} y={horizon} width={width} height={height - horizon} fill="url(#water)" />
      {/* The bridge over the lagoon */}
      <Rect x={0} y={horizon + height * 0.08} width={width} height={3} fill="#1A0D1F" />
      {Array.from({ length: 12 }, (_, i) => (
        <Rect key={i} x={(i + 0.5) * (width / 12)} y={horizon + height * 0.08} width={2.5} height={height * 0.1} fill="#1A0D1F" />
      ))}
      {/* An ayo board on the jetty, seeds in its pits */}
      <Rect x={boardX - 4} y={boardY + boardH - 2} width={boardW + 8} height={height * 0.05} fill="#1A0D1F" />
      <Rect x={boardX} y={boardY} width={boardW} height={boardH} rx={boardH * 0.22} fill={gameColors.wood} />
      <Rect x={boardX} y={boardY + boardH * 0.62} width={boardW} height={boardH * 0.38} rx={boardH * 0.2} fill={gameColors.woodDark} opacity={0.55} />
      {Array.from({ length: 12 }, (_, i) => {
        const col = i % 6;
        const row = Math.floor(i / 6);
        const cx = boardX + boardW * (0.1 + col * 0.16);
        const cy = boardY + boardH * (row === 0 ? 0.3 : 0.7);
        const r = boardH * 0.16;
        return (
          <G key={i}>
            <Circle cx={cx} cy={cy} r={r} fill={gameColors.pit} />
            {Array.from({ length: (i * 5) % 4 + 1 }, (_, n) => (
              <Circle key={n} cx={cx + (n % 2 ? r * 0.35 : -r * 0.3)} cy={cy + (n > 1 ? r * 0.3 : -r * 0.25)} r={r * 0.32} fill={gameColors.seedLight} />
            ))}
          </G>
        );
      })}
    </Svg>
  );
});

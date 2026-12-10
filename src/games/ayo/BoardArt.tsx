import { memo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { seeded } from '../random';
import { gameColors } from '../theme';

const PITS = 6;

/** Seed positions inside a pit (fractions of the pit radius), so each pit looks hand-filled. */
function seedLayout(count: number, random: () => number): { x: number; y: number; r: number; turn: number }[] {
  const seeds = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.8;
    const distance = count === 1 ? 0 : 0.32 + random() * 0.18;
    seeds.push({ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance * 0.8, r: 0.27 + random() * 0.05, turn: random() * 180 });
  }
  return seeds;
}

/**
 * Cover art for Ayo: a carved hardwood board seen from slightly above, two rows of six pits
 * holding seeds, chip-carved triangles along the rim and a warm wood grain.
 */
export const AyoBoardArt = memo(function AyoBoardArt({ width, height }: { width: number; height: number }) {
  const random = seeded(7);
  const padX = width * 0.06;
  const padY = height * 0.12;
  const boardW = width - padX * 2;
  const boardH = height - padY * 2;
  const inner = { x: padX + boardH * 0.12, y: padY + boardH * 0.14, w: boardW - boardH * 0.24, h: boardH * 0.72 };
  const pitR = Math.min(inner.w / PITS / 2.35, inner.h / 4.4);
  const rows = [inner.y + inner.h * 0.27, inner.y + inner.h * 0.73];
  const pits = rows.flatMap((cy, row) =>
    Array.from({ length: PITS }, (_, i) => ({
      cx: inner.x + (inner.w / PITS) * (i + 0.5),
      cy,
      seeds: seedLayout(row === 0 ? [4, 3, 5, 4, 2, 4][i]! : [4, 6, 1, 4, 4, 3][i]!, random),
    })),
  );
  // Chip-carved triangles along the top and bottom rims.
  const notches = Math.floor(boardW / 16);
  const notchPath = Array.from({ length: notches }, (_, i) => {
    const x = padX + boardH * 0.1 + ((boardW - boardH * 0.2) / notches) * i;
    const w = (boardW - boardH * 0.2) / notches;
    const top = padY + boardH * 0.035;
    const bottom = padY + boardH * 0.965;
    const d = boardH * 0.07;
    return `M${x} ${top} L${x + w / 2} ${top + d} L${x + w} ${top} Z M${x} ${bottom} L${x + w / 2} ${bottom - d} L${x + w} ${bottom} Z`;
  }).join(' ');
  const grain = Array.from({ length: 9 }, (_, i) => {
    const y = padY + (boardH / 9) * (i + 0.5);
    const wobble = boardH * 0.03;
    return `M${padX} ${y} C${padX + boardW * 0.3} ${y - wobble} ${padX + boardW * 0.6} ${y + wobble} ${padX + boardW} ${y - wobble * 0.5}`;
  });

  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="ayoBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gameColors.matLight} />
          <Stop offset="1" stopColor={gameColors.night} />
        </LinearGradient>
        <LinearGradient id="ayoWood" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gameColors.woodLight} />
          <Stop offset="0.55" stopColor={gameColors.wood} />
          <Stop offset="1" stopColor={gameColors.woodDark} />
        </LinearGradient>
        <RadialGradient id="ayoPit" cx="50%" cy="38%" r="60%">
          <Stop offset="0" stopColor="#1A0E05" />
          <Stop offset="0.75" stopColor={gameColors.pit} />
          <Stop offset="1" stopColor={gameColors.pitRim} />
        </RadialGradient>
        <RadialGradient id="ayoSeed" cx="35%" cy="30%" r="70%">
          <Stop offset="0" stopColor="#E8C9A0" />
          <Stop offset="0.45" stopColor={gameColors.seedLight} />
          <Stop offset="1" stopColor={gameColors.seed} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#ayoBg)" />
      {/* Board shadow on the table, then the board itself. */}
      <Rect x={padX + 3} y={padY + 5} width={boardW} height={boardH} rx={boardH * 0.22} fill="#00000066" />
      <Rect x={padX} y={padY} width={boardW} height={boardH} rx={boardH * 0.22} fill="url(#ayoWood)" />
      <G opacity={0.22}>
        {grain.map((d, i) => (
          <Path key={i} d={d} stroke={gameColors.woodDark} strokeWidth={1} fill="none" />
        ))}
      </G>
      <Path d={notchPath} fill={gameColors.woodDark} opacity={0.75} />
      {/* The carved playing field, slightly sunken. */}
      <Rect x={inner.x} y={inner.y} width={inner.w} height={inner.h} rx={inner.h * 0.18} fill={gameColors.woodDark} opacity={0.35} />
      <Path
        d={`M${inner.x + inner.w * 0.02} ${inner.y + inner.h / 2} H${inner.x + inner.w * 0.98}`}
        stroke={gameColors.woodDark}
        strokeWidth={1.2}
        opacity={0.6}
      />
      {pits.map((pit, index) => (
        <G key={index}>
          <Ellipse cx={pit.cx} cy={pit.cy + pitR * 0.08} rx={pitR * 1.04} ry={pitR * 0.98} fill={gameColors.woodLight} opacity={0.45} />
          <Ellipse cx={pit.cx} cy={pit.cy} rx={pitR} ry={pitR * 0.92} fill="url(#ayoPit)" />
          {pit.seeds.map((seed, i) => (
            <G key={i}>
              <Ellipse
                cx={pit.cx + seed.x * pitR}
                cy={pit.cy + seed.y * pitR + pitR * 0.05}
                rx={seed.r * pitR}
                ry={seed.r * pitR * 0.82}
                fill="url(#ayoSeed)"
                rotation={seed.turn}
                originX={pit.cx + seed.x * pitR}
                originY={pit.cy + seed.y * pitR}
              />
              <Circle
                cx={pit.cx + seed.x * pitR - seed.r * pitR * 0.3}
                cy={pit.cy + seed.y * pitR - seed.r * pitR * 0.25}
                r={seed.r * pitR * 0.22}
                fill="#FFF3DF"
                opacity={0.55}
              />
            </G>
          ))}
        </G>
      ))}
      {/* Carved end handles. */}
      {[padX + boardH * 0.06, padX + boardW - boardH * 0.06].map((x, i) => (
        <Circle key={i} cx={x} cy={padY + boardH / 2} r={boardH * 0.035} fill={gameColors.woodDark} />
      ))}
    </Svg>
  );
});

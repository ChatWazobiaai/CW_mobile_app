import { memo } from 'react';
import Svg, { Circle, Polygon, Rect } from 'react-native-svg';

import { seeded } from '../random';
import { PALETTES, type Motif, type PuzzleLevel } from './engine';

/** The whole cloth is drawn on a 300 by 300 canvas; tiles show their own square of it. */
export const CANVAS = 300;

type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string; opacity?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill: string; opacity?: number }
  | { kind: 'poly'; points: [number, number][]; fill: string; opacity?: number };

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function boxOf(shape: Shape): Box {
  if (shape.kind === 'rect') return { x0: shape.x, y0: shape.y, x1: shape.x + shape.w, y1: shape.y + shape.h };
  if (shape.kind === 'circle') return { x0: shape.cx - shape.r, y0: shape.cy - shape.r, x1: shape.cx + shape.r, y1: shape.cy + shape.r };
  const xs = shape.points.map((p) => p[0]);
  const ys = shape.points.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function motif(kind: Motif, x: number, y: number, w: number, h: number, fg: string, accent: string): Shape[] {
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (kind) {
    case 'diamond':
      return [
        { kind: 'poly', points: [[cx, y + h * 0.08], [x + w * 0.92, cy], [cx, y + h * 0.92], [x + w * 0.08, cy]], fill: fg },
        { kind: 'poly', points: [[cx, y + h * 0.32], [x + w * 0.68, cy], [cx, y + h * 0.68], [x + w * 0.32, cy]], fill: accent },
      ];
    case 'zigzag': {
      const shapes: Shape[] = [];
      for (let i = 0; i < 2; i += 1) {
        const top = y + h * (0.15 + i * 0.4);
        shapes.push({ kind: 'poly', points: [[x, top + h * 0.3], [cx, top], [x + w, top + h * 0.3], [x + w, top + h * 0.45], [cx, top + h * 0.15], [x, top + h * 0.45]], fill: i ? accent : fg });
      }
      return shapes;
    }
    case 'circle':
      return [
        { kind: 'circle', cx, cy, r: Math.min(w, h) * 0.42, fill: fg },
        { kind: 'circle', cx, cy, r: Math.min(w, h) * 0.26, fill: accent },
        { kind: 'circle', cx, cy, r: Math.min(w, h) * 0.1, fill: fg },
      ];
    case 'cross':
      return [
        { kind: 'rect', x: x + w * 0.38, y: y + h * 0.1, w: w * 0.24, h: h * 0.8, fill: fg },
        { kind: 'rect', x: x + w * 0.1, y: y + h * 0.38, w: w * 0.8, h: h * 0.24, fill: fg },
        { kind: 'rect', x: x + w * 0.44, y: y + h * 0.44, w: w * 0.12, h: h * 0.12, fill: accent },
      ];
    case 'triangle':
      return [
        { kind: 'poly', points: [[x + w * 0.1, y + h * 0.9], [cx, y + h * 0.1], [x + w * 0.9, y + h * 0.9]], fill: fg },
        { kind: 'poly', points: [[x + w * 0.32, y + h * 0.5], [x + w * 0.68, y + h * 0.5], [cx, y + h * 0.82]], fill: accent },
      ];
    case 'stripe':
    default:
      return [0.15, 0.42, 0.69].map((at, i) => ({ kind: 'rect', x: x + w * at, y: y + h * 0.06, w: w * 0.16, h: h * 0.88, fill: i === 1 ? accent : fg }));
  }
}

/** Every shape of a level's cloth: bands of motifs, plus a sun and a thread that make each square unique. */
export function patternShapes(level: PuzzleLevel): Shape[] {
  const [a, b, c, d] = PALETTES[level.palette]!.colors;
  const random = seeded(level.seed + 17);
  const shapes: Shape[] = [];
  const bandH = CANVAS / level.bands.length;
  // One repeat more than there are columns, so no two squares of a band look alike.
  const repeats = level.size + 1;
  level.bands.forEach((kind, band) => {
    const y = band * bandH;
    shapes.push({ kind: 'rect', x: 0, y, w: CANVAS, h: bandH, fill: band % 2 === 0 ? d : c });
    const w = CANVAS / repeats;
    for (let i = 0; i < repeats; i += 1) {
      shapes.push(...motif(kind, i * w, y + bandH * 0.1, w, bandH * 0.8, band % 2 === 0 ? a : b, band % 2 === 0 ? c : a));
    }
    shapes.push({ kind: 'rect', x: 0, y: y + bandH - 3, w: CANVAS, h: 3, fill: b, opacity: 0.8 });
  });
  shapes.push({ kind: 'circle', cx: CANVAS * (0.3 + random() * 0.4), cy: CANVAS * (0.3 + random() * 0.4), r: CANVAS * 0.36, fill: b, opacity: 0.22 });
  const slope = 0.4 + random() * 0.4;
  shapes.push({ kind: 'poly', points: [[0, CANVAS * slope], [CANVAS, CANVAS * (slope - 0.3)], [CANVAS, CANVAS * (slope - 0.24)], [0, CANVAS * (slope + 0.06)]], fill: a, opacity: 0.3 });
  return shapes;
}

function render(shape: Shape, key: number) {
  if (shape.kind === 'rect') return <Rect key={key} x={shape.x} y={shape.y} width={shape.w} height={shape.h} fill={shape.fill} opacity={shape.opacity} />;
  if (shape.kind === 'circle') return <Circle key={key} cx={shape.cx} cy={shape.cy} r={shape.r} fill={shape.fill} opacity={shape.opacity} />;
  return <Polygon key={key} points={shape.points.map((p) => p.join(',')).join(' ')} fill={shape.fill} opacity={shape.opacity} />;
}

/** One square of the cloth: only the shapes that reach into it are drawn. */
export const PatternTile = memo(function PatternTile({ shapes, size, tile, pixels }: { shapes: Shape[]; size: number; tile: number; pixels: number }) {
  const part = CANVAS / size;
  const x = (tile % size) * part;
  const y = Math.floor(tile / size) * part;
  const inside = shapes.filter((shape) => {
    const box = boxOf(shape);
    return box.x1 > x && box.x0 < x + part && box.y1 > y && box.y0 < y + part;
  });
  return (
    <Svg width={pixels} height={pixels} viewBox={`${x} ${y} ${part} ${part}`}>
      {inside.map((shape, i) => render(shape, i))}
    </Svg>
  );
});

/** The finished cloth. */
export const PatternPicture = memo(function PatternPicture({ shapes, pixels }: { shapes: Shape[]; pixels: number }) {
  return (
    <Svg width={pixels} height={pixels} viewBox={`0 0 ${CANVAS} ${CANVAS}`}>
      {shapes.map((shape, i) => render(shape, i))}
    </Svg>
  );
});

export type { Shape };

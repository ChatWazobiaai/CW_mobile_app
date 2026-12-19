import { Fragment, type ReactElement } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { gameColors } from '../theme';
import { BUS_BACK, BUS_FRONT, BUS_HEIGHT, LANE_WIDTH, RIDEABLE, SLIDE_HEIGHT, type DanfoState, type Obstacle, type Pickup } from './engine';

/** Camera: behind and above the runner, looking down the road. */
const CAMERA_BACK = 4.2;
const DRIVE_BACK = 7;
const FAR = 80;
const ROAD_HALF = LANE_WIDTH * 1.5 + 0.35;

interface View {
  /** How far behind the player the camera sits; further back when driving, so the bus fits. */
  back: number;
  width: number;
  height: number;
  horizon: number;
  focal: number;
  cameraY: number;
}

export function makeView(width: number, height: number, back = CAMERA_BACK): View {
  const horizon = height * 0.3;
  const focal = width * 1.05;
  // The runner's feet sit at 80% of the height.
  const cameraY = ((height * 0.8 - horizon) * back) / focal;
  return { back, width, height, horizon, focal, cameraY };
}

/** Screen point of a world point, and the pixels per metre at that depth. */
function project(view: View, x: number, y: number, z: number): { sx: number; sy: number; scale: number } {
  const depth = Math.max(0.3, z + view.back);
  const scale = view.focal / depth;
  return { sx: view.width / 2 + x * scale, sy: view.horizon + (view.cameraY - y) * scale, scale };
}

const pts = (list: { sx: number; sy: number }[]) => list.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ');
/** One closed outline for a path: many same-coloured pieces drawn as one shape are far cheaper than one shape each. */
const outline = (list: { sx: number; sy: number }[]) => `M${list.map((p) => `${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`).join('L')}Z`;

/** A box: front face, top, and the side that faces the middle of the road. */
function box(view: View, key: string, x: number, halfWidth: number, bottom: number, top: number, z: number, length: number, front: string, roof: string, side: string): ReactElement[] {
  const near = Math.max(z, -view.back + 0.4);
  const far = z + length;
  if (far <= near) return [];
  const fl = project(view, x - halfWidth, bottom, near);
  const fr = project(view, x + halfWidth, bottom, near);
  const ftl = project(view, x - halfWidth, top, near);
  const ftr = project(view, x + halfWidth, top, near);
  const btl = project(view, x - halfWidth, top, far);
  const btr = project(view, x + halfWidth, top, far);
  const shapes: ReactElement[] = [];
  // The side nearer the centre of view shows.
  if (x > 0.05) {
    const bbl = project(view, x - halfWidth, bottom, far);
    shapes.push(<Polygon key={`${key}s`} points={pts([ftl, btl, bbl, fl])} fill={side} />);
  } else if (x < -0.05) {
    const bbr = project(view, x + halfWidth, bottom, far);
    shapes.push(<Polygon key={`${key}s`} points={pts([ftr, btr, bbr, fr])} fill={side} />);
  }
  if (view.cameraY > top) shapes.push(<Polygon key={`${key}t`} points={pts([ftl, ftr, btr, btl])} fill={roof} />);
  shapes.push(<Rect key={`${key}f`} x={fl.sx} y={ftl.sy} width={fr.sx - fl.sx} height={fl.sy - ftl.sy} fill={front} />);
  return shapes;
}

interface Paint {
  body: string;
  roof: string;
  side: string;
  stripe: string;
}

const DANFO_PAINT: Paint = { body: '#F5C518', roof: '#E8B70E', side: '#D3A20A', stripe: '#141414' };
const BRT_PAINT: Paint = { body: '#2563B8', roof: '#3274CC', side: '#1B4F96', stripe: '#E63946' };
const GLASS = '#1A2431';
const SHINE = '#FFFFFF2E';

/** Soft shadow on the road under a vehicle. */
function groundShadow(view: View, key: string, x: number, halfWidth: number, near: number, far: number): ReactElement {
  const n = Math.max(near, -view.back + 0.4);
  const corners = [project(view, x - halfWidth - 0.08, 0, n), project(view, x + halfWidth + 0.08, 0, n), project(view, x + halfWidth + 0.08, 0, far), project(view, x - halfWidth - 0.08, 0, far)];
  return <Polygon key={`${key}sh`} points={pts(corners)} fill="#00000052" />;
}

/**
 * A bus or minibus: body, roof rack, windows and wheels down the visible side, and the front
 * (oncoming traffic) or the back (the player's own danfo) with lights, glass and number plate.
 */
function vehicleShapes(view: View, k: string, x: number, bottom: number, z: number, length: number, height: number, paint: Paint, facing: 'front' | 'rear', label?: string): ReactElement[] {
  const half = 0.5;
  const top = bottom + height;
  const near = Math.max(z, -view.back + 0.4);
  const far = z + length;
  if (far <= near) return [];
  const shapes: ReactElement[] = [groundShadow(view, k, x, half, near, far)];
  shapes.push(...box(view, k, x, half, bottom + 0.1, top, z, length, paint.body, paint.roof, paint.side));

  // The visible side: a row of windows, a stripe and two wheels.
  const sideX = x > 0.05 ? x - half : x < -0.05 ? x + half : null;
  if (sideX !== null) {
    const panes = Math.max(2, Math.round(length / 1.3));
    const span = (far - near - 0.7) / panes;
    for (let i = 0; i < panes; i += 1) {
      const za = near + 0.45 + i * span;
      const zb = za + span * 0.8;
      if (zb <= za) continue;
      shapes.push(
        <Polygon
          key={`${k}sw${i}`}
          points={pts([project(view, sideX, bottom + height * 0.58, za), project(view, sideX, bottom + height * 0.88, za), project(view, sideX, bottom + height * 0.88, zb), project(view, sideX, bottom + height * 0.58, zb)])}
          fill={GLASS}
        />,
      );
    }
    shapes.push(
      <Polygon
        key={`${k}ss`}
        points={pts([project(view, sideX, bottom + height * 0.42, near), project(view, sideX, bottom + height * 0.5, near), project(view, sideX, bottom + height * 0.5, far), project(view, sideX, bottom + height * 0.42, far)])}
        fill={paint.stripe}
      />,
    );
    for (const [i, zw] of [near + 0.65, far - 0.65].entries()) {
      if (zw <= near) continue;
      const wheel = project(view, sideX, bottom + 0.2, zw);
      shapes.push(
        <Ellipse key={`${k}wh${i}`} cx={wheel.sx} cy={wheel.sy} rx={0.1 * wheel.scale} ry={0.21 * wheel.scale} fill="#0E0E10" />,
        <Ellipse key={`${k}hb${i}`} cx={wheel.sx} cy={wheel.sy} rx={0.04 * wheel.scale} ry={0.09 * wheel.scale} fill="#8A8F98" />,
      );
    }
  }

  // Roof rack.
  if (view.cameraY > top) {
    for (const rx of [-0.3, 0.3]) {
      const a = project(view, x + rx, top + 0.06, near + 0.3);
      const b = project(view, x + rx, top + 0.06, far - 0.3);
      shapes.push(<Line key={`${k}rk${rx}`} x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} stroke="#3A3A3A" strokeWidth={Math.max(1, 0.04 * a.scale)} />);
    }
  }

  // The face nearest the camera.
  const fl = project(view, x - half, bottom + 0.1, near);
  const ftl = project(view, x - half, top, near);
  const s = fl.scale;
  const w = s * half * 2;
  const h = fl.sy - ftl.sy;
  const left = fl.sx;
  const topY = ftl.sy;
  const glassTop = facing === 'front' ? 0.08 : 0.1;
  const glassHeight = facing === 'front' ? 0.34 : 0.26;
  const inset = facing === 'front' ? 0.07 : 0.12;
  shapes.push(
    <Rect key={`${k}gl`} x={left + w * inset} y={topY + h * glassTop} width={w * (1 - inset * 2)} height={h * glassHeight} rx={w * 0.04} fill={GLASS} />,
    <Polygon
      key={`${k}gs`}
      points={pts([
        { sx: left + w * (inset + 0.1), sy: topY + h * (glassTop + glassHeight) },
        { sx: left + w * (inset + 0.32), sy: topY + h * glassTop },
        { sx: left + w * (inset + 0.44), sy: topY + h * glassTop },
        { sx: left + w * (inset + 0.22), sy: topY + h * (glassTop + glassHeight) },
      ])}
      fill={SHINE}
    />,
    <Rect key={`${k}b1`} x={left} y={topY + h * 0.5} width={w} height={h * 0.06} fill={paint.stripe} />,
    <Rect key={`${k}b2`} x={left} y={topY + h * 0.6} width={w} height={h * 0.06} fill={paint.stripe} />,
    <Rect key={`${k}bp`} x={left - w * 0.02} y={topY + h * 0.88} width={w * 1.04} height={h * 0.12} rx={w * 0.03} fill="#2B2D31" />,
    <Rect key={`${k}pl`} x={left + w * 0.38} y={topY + h * 0.76} width={w * 0.24} height={h * 0.09} rx={w * 0.01} fill="#F4F6F8" />,
  );
  if (facing === 'front') {
    shapes.push(
      <Rect key={`${k}gr`} x={left + w * 0.3} y={topY + h * 0.7} width={w * 0.4} height={h * 0.05} fill="#2B2D31" />,
      <Rect key={`${k}l1`} x={left + w * 0.06} y={topY + h * 0.72} width={w * 0.17} height={h * 0.09} rx={w * 0.03} fill="#FFF6D0" />,
      <Rect key={`${k}l2`} x={left + w * 0.77} y={topY + h * 0.72} width={w * 0.17} height={h * 0.09} rx={w * 0.03} fill="#FFF6D0" />,
    );
  } else {
    shapes.push(
      <Rect key={`${k}l1`} x={left + w * 0.05} y={topY + h * 0.7} width={w * 0.12} height={h * 0.14} rx={w * 0.02} fill="#E5242B" />,
      <Rect key={`${k}l2`} x={left + w * 0.83} y={topY + h * 0.7} width={w * 0.12} height={h * 0.14} rx={w * 0.02} fill="#E5242B" />,
    );
  }
  if (label && w > 30) {
    shapes.push(
      <SvgText key={`${k}lb`} x={left + w / 2} y={topY + h * 0.47} fontSize={h * 0.1} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">
        {label}
      </SvgText>,
    );
  }
  return shapes;
}

function obstacleShapes(view: View, o: Obstacle): ReactElement[] {
  const x = o.lane * LANE_WIDTH;
  const k = `o${o.id}`;
  const p = project(view, x, 0, Math.max(o.z, -view.back + 0.4));
  const s = p.scale;
  switch (o.kind) {
    case 'danfo':
      return vehicleShapes(view, k, x, 0, o.z, o.length, o.top, DANFO_PAINT, 'front');
    case 'brt':
      return vehicleShapes(view, k, x, 0, o.z, o.length, o.top, BRT_PAINT, 'front', 'BRT');
    case 'okada':
      return [
        <Ellipse key={`${k}sh`} cx={p.sx} cy={p.sy} rx={0.34 * s} ry={0.07 * s} fill="#00000052" />,
        <Rect key={`${k}wh`} x={p.sx - 0.07 * s} y={p.sy - 0.44 * s} width={0.14 * s} height={0.44 * s} rx={0.07 * s} fill="#101012" />,
        <Rect key={`${k}fk`} x={p.sx - 0.03 * s} y={p.sy - 0.62 * s} width={0.06 * s} height={0.22 * s} fill="#9AA0A8" />,
        <Rect key={`${k}bd`} x={p.sx - 0.22 * s} y={p.sy - 0.62 * s} width={0.44 * s} height={0.2 * s} rx={0.06 * s} fill="#C1121F" />,
        <Circle key={`${k}lt`} cx={p.sx} cy={p.sy - 0.52 * s} r={0.06 * s} fill="#FFF6D0" />,
        <Line key={`${k}hb`} x1={p.sx - 0.34 * s} y1={p.sy - 0.66 * s} x2={p.sx + 0.34 * s} y2={p.sy - 0.66 * s} stroke="#2B2D31" strokeWidth={0.05 * s} strokeLinecap="round" />,
        <Line key={`${k}a1`} x1={p.sx - 0.16 * s} y1={p.sy - 0.9 * s} x2={p.sx - 0.32 * s} y2={p.sy - 0.68 * s} stroke="#1E7A52" strokeWidth={0.08 * s} strokeLinecap="round" />,
        <Line key={`${k}a2`} x1={p.sx + 0.16 * s} y1={p.sy - 0.9 * s} x2={p.sx + 0.32 * s} y2={p.sy - 0.68 * s} stroke="#1E7A52" strokeWidth={0.08 * s} strokeLinecap="round" />,
        <Rect key={`${k}rd`} x={p.sx - 0.18 * s} y={p.sy - 1.0 * s} width={0.36 * s} height={0.38 * s} rx={0.08 * s} fill="#1E7A52" />,
        <Circle key={`${k}hd`} cx={p.sx} cy={p.sy - 1.1 * s} r={0.14 * s} fill="#2B2D31" />,
        <Rect key={`${k}vs`} x={p.sx - 0.1 * s} y={p.sy - 1.12 * s} width={0.2 * s} height={0.06 * s} rx={0.02 * s} fill="#9FD3F5" />,
      ];
    case 'roadblock': {
      const w = 1.0 * s;
      const left = p.sx - w / 2;
      const shapes: ReactElement[] = [
        <Ellipse key={`${k}sh`} cx={p.sx} cy={p.sy} rx={0.52 * s} ry={0.05 * s} fill="#00000040" />,
        <Rect key={`${k}l1`} x={left + w * 0.08} y={p.sy - 0.6 * s} width={0.06 * s} height={0.6 * s} fill="#5A5E66" />,
        <Rect key={`${k}l2`} x={left + w * 0.86} y={p.sy - 0.6 * s} width={0.06 * s} height={0.6 * s} fill="#5A5E66" />,
      ];
      for (let i = 0; i < 6; i += 1) {
        shapes.push(<Rect key={`${k}s${i}`} x={left + (w / 6) * i} y={p.sy - 0.58 * s} width={w / 6 + 0.5} height={0.22 * s} fill={i % 2 ? '#FFFFFF' : '#E63946'} />);
      }
      shapes.push(<Circle key={`${k}w`} cx={left + w * 0.11} cy={p.sy - 0.66 * s} r={0.05 * s} fill="#FF9F1C" />);
      return shapes;
    }
    case 'stall': {
      const w = 1.1 * s;
      const left = p.sx - w / 2;
      const shapes: ReactElement[] = [
        <Rect key={`${k}p1`} x={left + w * 0.04} y={p.sy - o.top * s} width={0.05 * s} height={o.top * s} fill="#5A5E66" />,
        <Rect key={`${k}p2`} x={left + w * 0.92} y={p.sy - o.top * s} width={0.05 * s} height={o.top * s} fill="#5A5E66" />,
        ...box(view, k, x, 0.55, o.bottom, o.top, o.z, o.length, '#2A9D8F', '#E9C46A', '#21867A'),
      ];
      // Striped awning edge.
      for (let i = 0; i < 6; i += 1) {
        shapes.push(<Rect key={`${k}a${i}`} x={left + (w / 6) * i} y={p.sy - o.bottom * s - 0.2 * s} width={w / 6 + 0.5} height={0.2 * s} fill={i % 2 ? '#F4F1DE' : '#E76F51'} />);
      }
      return shapes;
    }
    default:
      return [];
  }
}

function pickupShapes(view: View, p: Pickup, time: number): ReactElement[] {
  const at = project(view, p.x, p.y, p.z);
  const s = at.scale;
  const k = `p${p.id}`;
  const bob = Math.sin(time * 4 + p.id) * 0.05 * s;
  switch (p.kind) {
    case 'cowrie':
      return [
        <Ellipse key={k} cx={at.sx} cy={at.sy + bob} rx={0.13 * s} ry={0.18 * s} fill="#FBF3E0" stroke="#C9A66B" strokeWidth={0.02 * s} />,
        <Line key={`${k}l`} x1={at.sx} y1={at.sy + bob - 0.12 * s} x2={at.sx} y2={at.sy + bob + 0.12 * s} stroke="#8A6A3A" strokeWidth={0.03 * s} />,
      ];
    case 'gem':
      return [
        <Polygon
          key={k}
          points={pts([
            { sx: at.sx, sy: at.sy + bob - 0.25 * s },
            { sx: at.sx + 0.18 * s, sy: at.sy + bob },
            { sx: at.sx, sy: at.sy + bob + 0.25 * s },
            { sx: at.sx - 0.18 * s, sy: at.sy + bob },
          ])}
          fill="#14D163"
          stroke="#0B7A3B"
          strokeWidth={0.03 * s}
        />,
      ];
    case 'orb':
      return [
        <Circle key={`${k}g`} cx={at.sx} cy={at.sy + bob} r={0.34 * s} fill="#F2B70544" />,
        <Circle key={k} cx={at.sx} cy={at.sy + bob} r={0.24 * s} fill={gameColors.gold} />,
        <SvgText key={`${k}t`} x={at.sx} y={at.sy + bob + 0.09 * s} fontSize={0.24 * s} fontWeight="bold" fill="#111" textAnchor="middle">
          Aa
        </SvgText>,
      ];
    default: {
      // Power-ups: a coloured token with a letter; the HUD shows the icon while it lasts.
      const tone = p.kind === 'magnet' ? '#E63946' : p.kind === 'double' ? '#7B2CBF' : p.kind === 'boost' ? '#F77F00' : '#2A9D8F';
      const glyph = p.kind === 'magnet' ? 'U' : p.kind === 'double' ? '2×' : p.kind === 'boost' ? '»' : '⇡';
      return [
        <Circle key={k} cx={at.sx} cy={at.sy + bob} r={0.26 * s} fill={tone} stroke="#FFFFFF" strokeWidth={0.04 * s} />,
        <SvgText key={`${k}t`} x={at.sx} y={at.sy + bob + 0.09 * s} fontSize={0.26 * s} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">
          {glyph}
        </SvgText>,
      ];
    }
  }
}

const SKIN = '#7A4A2A';

function runnerShapes(view: View, state: DanfoState): ReactElement[] {
  const r = state.runner;
  const feet = project(view, r.x, r.y, 0);
  const ground = project(view, r.x, r.ground, 0);
  const s = feet.scale;
  const sliding = r.slideLeft > 0 && r.y <= r.ground + 0.05;
  const boosting = state.powers.boost > 0;
  const swing = Math.sin(r.stride) * 0.22 * s;
  const shadowSize = Math.max(0.4, 1 - (r.y - r.ground) * 0.25);
  const shapes: ReactElement[] = [<Ellipse key="shadow" cx={ground.sx} cy={ground.sy} rx={0.3 * s * shadowSize} ry={0.07 * s * shadowSize} fill="#00000059" />];
  if (boosting) {
    // A jetpack on the back.
    shapes.push(
      <Polygon key="bf" points={pts([{ sx: feet.sx - 0.16 * s, sy: feet.sy - 0.5 * s }, { sx: feet.sx + 0.16 * s, sy: feet.sy - 0.5 * s }, { sx: feet.sx, sy: feet.sy + 0.1 * s }])} fill="#FFB703" />,
      <Polygon key="bf2" points={pts([{ sx: feet.sx - 0.08 * s, sy: feet.sy - 0.5 * s }, { sx: feet.sx + 0.08 * s, sy: feet.sy - 0.5 * s }, { sx: feet.sx, sy: feet.sy - 0.12 * s }])} fill="#FFF3C4" />,
      <Rect key="bp" x={feet.sx - 0.2 * s} y={feet.sy - 0.95 * s} width={0.4 * s} height={0.45 * s} rx={0.08 * s} fill="#8A9099" />,
    );
  }
  const base = feet.sy;
  if (sliding) {
    shapes.push(
      <Line key="sl" x1={feet.sx - 0.25 * s} y1={base - 0.12 * s} x2={feet.sx + 0.25 * s} y2={base - 0.1 * s} stroke="#1D3557" strokeWidth={0.15 * s} strokeLinecap="round" />,
      <Rect key="sb" x={feet.sx - 0.3 * s} y={base - SLIDE_HEIGHT * s} width={0.6 * s} height={0.3 * s} rx={0.1 * s} fill="#1E7A52" />,
      <Rect key="sp" x={feet.sx - 0.28 * s} y={base - SLIDE_HEIGHT * s + 0.06 * s} width={0.56 * s} height={0.07 * s} fill="#F4A261" />,
      <Circle key="sh" cx={feet.sx} cy={base - SLIDE_HEIGHT * s - 0.06 * s} r={0.15 * s} fill={SKIN} />,
      <Rect key="sc" x={feet.sx - 0.16 * s} y={base - SLIDE_HEIGHT * s - 0.22 * s} width={0.32 * s} height={0.09 * s} rx={0.04 * s} fill="#E63946" />,
    );
    return shapes;
  }
  const airborne = r.y > r.ground + 0.05;
  const footA = { x: feet.sx - 0.08 * s + (airborne ? -0.1 * s : swing), y: base - (airborne ? 0.14 : 0.02) * s };
  const footB = { x: feet.sx + 0.08 * s + (airborne ? 0.1 * s : -swing), y: base - (airborne ? 0.14 : 0.02) * s };
  shapes.push(
    <Line key="l1" x1={feet.sx - 0.08 * s} y1={base - 0.5 * s} x2={footA.x} y2={footA.y} stroke="#1D3557" strokeWidth={0.14 * s} strokeLinecap="round" />,
    <Line key="l2" x1={feet.sx + 0.08 * s} y1={base - 0.5 * s} x2={footB.x} y2={footB.y} stroke="#1D3557" strokeWidth={0.14 * s} strokeLinecap="round" />,
    <Ellipse key="f1" cx={footA.x} cy={footA.y} rx={0.09 * s} ry={0.05 * s} fill="#F5F5F5" />,
    <Ellipse key="f2" cx={footB.x} cy={footB.y} rx={0.09 * s} ry={0.05 * s} fill="#F5F5F5" />,
    <Line key="a1" x1={feet.sx - 0.2 * s} y1={base - 0.84 * s} x2={feet.sx - 0.3 * s - swing * 0.4} y2={base - (airborne ? 1.08 : 0.58) * s} stroke={SKIN} strokeWidth={0.09 * s} strokeLinecap="round" />,
    <Line key="a2" x1={feet.sx + 0.2 * s} y1={base - 0.84 * s} x2={feet.sx + 0.3 * s + swing * 0.4} y2={base - (airborne ? 1.08 : 0.58) * s} stroke={SKIN} strokeWidth={0.09 * s} strokeLinecap="round" />,
    // Ankara-print shirt with a shaded side.
    <Rect key="body" x={feet.sx - 0.22 * s} y={base - 0.92 * s} width={0.44 * s} height={0.46 * s} rx={0.1 * s} fill="#1E7A52" />,
    <Rect key="bs" x={feet.sx + 0.08 * s} y={base - 0.92 * s} width={0.14 * s} height={0.46 * s} rx={0.06 * s} fill="#17603F" />,
    <Rect key="p1" x={feet.sx - 0.22 * s} y={base - 0.8 * s} width={0.44 * s} height={0.05 * s} fill="#F4A261" />,
    <Rect key="p2" x={feet.sx - 0.22 * s} y={base - 0.66 * s} width={0.44 * s} height={0.05 * s} fill="#E9C46A" />,
    <Circle key="d1" cx={feet.sx - 0.1 * s} cy={base - 0.72 * s} r={0.025 * s} fill="#E63946" />,
    <Circle key="d2" cx={feet.sx + 0.06 * s} cy={base - 0.58 * s} r={0.025 * s} fill="#E63946" />,
    <Rect key="neck" x={feet.sx - 0.05 * s} y={base - 0.99 * s} width={0.1 * s} height={0.08 * s} fill={SKIN} />,
    <Circle key="head" cx={feet.sx} cy={base - 1.06 * s} r={0.15 * s} fill={SKIN} />,
    <Rect key="cap" x={feet.sx - 0.16 * s} y={base - 1.23 * s} width={0.32 * s} height={0.1 * s} rx={0.05 * s} fill="#E63946" />,
    <Rect key="bill" x={feet.sx - 0.1 * s} y={base - 1.15 * s} width={0.2 * s} height={0.04 * s} rx={0.02 * s} fill="#B81D2A" />,
  );
  return shapes;
}

/** The player's own danfo, seen from behind; nitro shows as flames from the exhaust. */
function playerBusShapes(view: View, state: DanfoState): ReactElement[] {
  const r = state.runner;
  const sway = r.y > 0.02 ? 0 : Math.sin(r.stride * 2) * 0.012;
  const shapes = vehicleShapes(view, 'me', r.x, r.y + sway, -BUS_BACK, BUS_BACK + BUS_FRONT, BUS_HEIGHT, DANFO_PAINT, 'rear', 'WAZOBIA');
  if (r.y > 0.05) {
    // Lifted off the road: the shadow stays down there.
    const g = project(view, r.x, 0, -BUS_BACK + 0.4);
    shapes.unshift(<Ellipse key="liftShadow" cx={g.sx} cy={g.sy} rx={0.55 * g.scale} ry={0.08 * g.scale} fill="#00000040" />);
  }
  if (state.powers.boost > 0) {
    const ex = project(view, r.x - 0.3, r.y + 0.18, -BUS_BACK);
    const flicker = 0.8 + Math.sin(state.time * 40) * 0.2;
    shapes.push(
      <Ellipse key="ex1" cx={ex.sx} cy={ex.sy + 0.12 * ex.scale} rx={0.12 * ex.scale} ry={0.26 * ex.scale * flicker} fill="#FF7A00" />,
      <Ellipse key="ex2" cx={ex.sx} cy={ex.sy + 0.08 * ex.scale} rx={0.06 * ex.scale} ry={0.14 * ex.scale * flicker} fill="#FFE29A" />,
    );
  }
  return shapes;
}

/** Painted concrete, glass and bright shop colours along a Lagos street: [front, roof, side]. */
const FACADES: [string, string, string][] = [
  ['#E9E5DC', '#C9C4B8', '#D6D1C6'],
  ['#A9C3D6', '#8AA6BB', '#97B3C7'],
  ['#F2C14E', '#D4A32F', '#E2B13E'],
  ['#8FB996', '#729D79', '#80AB87'],
  ['#E07A5F', '#C2644B', '#D06F55'],
  ['#5C7A99', '#4A6683', '#53708E'],
  ['#F4F1EA', '#D8D3C8', '#E6E2D9'],
  ['#7FA6C9', '#6690B6', '#7099BF'],
];
const WINDOW = '#2C3E52';
const SHOP_SIGNS = ['#E63946', '#1F5FAE', '#14A35C', '#F77F00', '#7B2CBF'];

/** Small whole-number hash, so each building keeps its look as it streams past. */
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Buildings lining both sides of the road: storeys of windows on the face that looks onto the road,
 * a coloured shop sign at street level, sized and painted per plot so the street stays the same.
 */
function buildingShapes(view: View, distance: number): { z: number; shapes: ReactElement[] }[] {
  const out: { z: number; shapes: ReactElement[] }[] = [];
  const plot = 9;
  const first = Math.floor((distance - view.back) / plot);
  for (let i = first; ; i += 1) {
    const start = i * plot - distance;
    if (start > FAR * 0.9) break;
    for (const side of [-1, 1]) {
      const seed = i * 2 + (side > 0 ? 1 : 0);
      const length = 6 + hash(seed) * 2.5;
      const height = 4.5 + hash(seed + 101) * 10;
      const half = 2;
      const inner = ROAD_HALF + 4.6;
      const x = side * (inner + half);
      const z = start + 0.4;
      const far = z + length;
      if (far < -view.back + 0.6) continue;
      const [front, roof, wall] = FACADES[Math.floor(hash(seed + 7) * FACADES.length)]!;
      const shapes = box(view, `bd${seed}`, x, half, 0, height, z, length, front, roof, wall);
      // The face toward the road: storeys of windows, near ones only, to keep the frame light.
      const faceX = x - side * half;
      if (z < 36) {
        const floors = Math.floor((height - 1.6) / 1.4);
        const bays = Math.max(2, Math.floor(length / 1.6));
        const near = Math.max(z, -view.back + 0.5);
        const bay = (far - near) / bays;
        let windows = '';
        for (let f = 0; f < floors; f += 1) {
          const y1 = 2.2 + f * 1.4;
          for (let b = 0; b < bays; b += 1) {
            const za = near + b * bay + bay * 0.25;
            const zb = near + b * bay + bay * 0.75;
            if (zb <= za || za < -view.back + 0.5) continue;
            windows += outline([project(view, faceX, y1, za), project(view, faceX, y1 + 0.75, za), project(view, faceX, y1 + 0.75, zb), project(view, faceX, y1, zb)]);
          }
        }
        if (windows) shapes.push(<Path key={`bw${seed}`} d={windows} fill={WINDOW} />);
        // Street-level shop sign along the front.
        shapes.push(
          <Polygon
            key={`bs${seed}`}
            points={pts([project(view, faceX, 1.3, near + 0.3), project(view, faceX, 1.8, near + 0.3), project(view, faceX, 1.8, far - 0.3), project(view, faceX, 1.3, far - 0.3)])}
            fill={SHOP_SIGNS[Math.floor(hash(seed + 33) * SHOP_SIGNS.length)]!}
          />,
          <Polygon
            key={`bd${seed}door`}
            points={pts([project(view, faceX, 0, near + length * 0.4), project(view, faceX, 1.2, near + length * 0.4), project(view, faceX, 1.2, near + length * 0.55), project(view, faceX, 0, near + length * 0.55)])}
            fill="#23272E"
          />,
        );
      }
      // Drawn by the far end, so street furniture in front of the building stays in front of it.
      out.push({ z: far, shapes });
    }
  }
  return out;
}

const WELCOME = ['Ẹ KÁÀBỌ̀', 'NNỌỌ', 'BARKA DA ZUWA', 'WELCOME', 'LAGOS'];
const BOARD_COLOURS = ['#E63946', '#1F5FAE', '#14A35C', '#F77F00', '#7B2CBF'];

/** Street furniture beside the road: lamp posts, palms and billboards, fixed in the world so they stream past. */
function roadsideShapes(view: View, distance: number): { z: number; shapes: ReactElement[] }[] {
  const out: { z: number; shapes: ReactElement[] }[] = [];
  const nearest = -view.back + 0.8;
  // `reach`: how far down the road this kind of prop is still worth drawing; beyond it, it's a few pixels.
  const each = (spacing: number, phase: number, draw: (z: number, index: number) => ReactElement[], reach = FAR * 0.85) => {
    const first = Math.ceil((distance + nearest - phase) / spacing);
    for (let i = first; ; i += 1) {
      const z = i * spacing + phase - distance;
      if (z > reach) break;
      out.push({ z, shapes: draw(z, i) });
    }
  };
  // Lamp posts in pairs: both posts with their arms as one shape, both lamp heads as another.
  each(12, 0, (z, i) => {
    let poles = '';
    let heads = '';
    let width = 1;
    for (const side of [-1, 1]) {
      const x = side * (ROAD_HALF + 0.55);
      const base = project(view, x, 0, z);
      const top = project(view, x, 3.4, z);
      const arm = project(view, x - side * 0.75, 3.5, z);
      width = Math.max(1, 0.07 * base.scale);
      poles += `M${base.sx.toFixed(1)} ${base.sy.toFixed(1)}L${top.sx.toFixed(1)} ${top.sy.toFixed(1)}L${arm.sx.toFixed(1)} ${arm.sy.toFixed(1)}`;
      const rx = 0.16 * base.scale;
      const ry = 0.05 * base.scale;
      const cy = arm.sy + 0.04 * base.scale;
      heads += `M${(arm.sx - rx).toFixed(1)} ${cy.toFixed(1)}a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(rx * 2).toFixed(1)} 0a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-rx * 2).toFixed(1)} 0Z`;
    }
    return [
      <Path key={`lp${i}`} d={poles} stroke="#4A5058" strokeWidth={width} strokeLinejoin="round" fill="none" />,
      <Path key={`lh${i}`} d={heads} fill="#E8EEF2" />,
    ];
  }, 55);
  each(9, 4.5, (z, i) => {
    const side = i % 2 ? 1 : -1;
    const x = side * (ROAD_HALF + 2.3);
    // A palm in three shapes: a tapering trunk, then its leaves in two shades.
    const left: { sx: number; sy: number }[] = [];
    const right: { sx: number; sy: number }[] = [];
    let prev = project(view, x, 0, z);
    for (let n = 0; n <= 5; n += 1) {
      const point = project(view, x + side * 0.35 * (n / 5) ** 2, (n / 5) * 3.6, z);
      const half = Math.max(0.5, ((0.16 - n * 0.015) * point.scale) / 2);
      left.push({ sx: point.sx - half, sy: point.sy });
      right.push({ sx: point.sx + half, sy: point.sy });
      prev = point;
    }
    const leaves = ['', ''];
    const s = prev.scale;
    [-150, -115, -70, -30, 10, 200].forEach((angle, n) => {
      const a = (angle * Math.PI) / 180;
      const tip = { sx: prev.sx + Math.cos(a) * 1.3 * s, sy: prev.sy + Math.sin(a) * 0.7 * s + 0.45 * s };
      const mid = { sx: (prev.sx + tip.sx) / 2, sy: (prev.sy + tip.sy) / 2 - 0.25 * s };
      const perp = { x: -Math.sin(a) * 0.14 * s, y: Math.cos(a) * 0.14 * s };
      leaves[n % 2] += outline([prev, { sx: mid.sx + perp.x, sy: mid.sy + perp.y }, tip, { sx: mid.sx - perp.x, sy: mid.sy - perp.y }]);
    });
    return [
      <Path key={`pt${i}`} d={outline([...left, ...right.reverse()])} fill="#7C735F" />,
      <Path key={`pl${i}a`} d={leaves[0]!} fill="#3FA34D" />,
      <Path key={`pl${i}b`} d={leaves[1]!} fill="#2F8F46" />,
    ];
  }, 58);
  each(55, 20, (z, i) => {
    const side = i % 2 ? -1 : 1;
    const x = side * (ROAD_HALF + 3.4);
    const tl = project(view, x - 1.4, 3.6, z);
    const br = project(view, x + 1.4, 2.1, z);
    const p1 = project(view, x - 0.9, 0, z);
    const p2 = project(view, x + 0.9, 0, z);
    const w = Math.max(1, 0.1 * p1.scale);
    const colour = BOARD_COLOURS[((i % BOARD_COLOURS.length) + BOARD_COLOURS.length) % BOARD_COLOURS.length]!;
    const word = WELCOME[((i % WELCOME.length) + WELCOME.length) % WELCOME.length]!;
    return [
      <Line key={`bp1${i}`} x1={p1.sx} y1={p1.sy} x2={p1.sx} y2={br.sy} stroke="#4A5058" strokeWidth={w} />,
      <Line key={`bp2${i}`} x1={p2.sx} y1={p2.sy} x2={p2.sx} y2={br.sy} stroke="#4A5058" strokeWidth={w} />,
      <Rect key={`bb${i}`} x={tl.sx} y={tl.sy} width={br.sx - tl.sx} height={br.sy - tl.sy} fill={colour} stroke="#FFFFFF" strokeWidth={Math.max(1, 0.06 * tl.scale)} />,
      <SvgText key={`bt${i}`} x={(tl.sx + br.sx) / 2} y={(tl.sy + br.sy) / 2 + 0.16 * tl.scale} fontSize={Math.max(4, 0.42 * tl.scale)} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">
        {word}
      </SvgText>,
    ];
  });
  return out;
}

/** Two layers of city on the horizon, drawn once per screen size. */
const skylineCache = new Map<string, { far: ReactElement; near: ReactElement }>();
function skyline(width: number, height: number, horizon: number) {
  const key = `${width}x${height}`;
  const cached = skylineCache.get(key);
  if (cached) return cached;
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const farShapes: ReactElement[] = [];
  for (let x = -60; x < width + 60; ) {
    const w = 18 + random() * 30;
    const h = height * (0.04 + random() * 0.1);
    farShapes.push(<Rect key={`f${farShapes.length}`} x={x} y={horizon - h} width={w - 1} height={h} fill="#9DB0C4" />);
    x += w;
  }
  const nearShapes: ReactElement[] = [];
  const tones = ['#4E6178', '#5C6E86', '#3F5670', '#6A7C93', '#465A73'];
  for (let x = -60; x < width + 60; ) {
    const w = 26 + random() * 34;
    const h = height * (0.03 + random() * 0.08);
    const tone = tones[Math.floor(random() * tones.length)]!;
    nearShapes.push(<Rect key={`n${nearShapes.length}`} x={x} y={horizon - h} width={w - 2} height={h} fill={tone} />);
    for (let wy = horizon - h + 5; wy < horizon - 4; wy += 7) {
      for (let wx = x + 4; wx < x + w - 7; wx += 7) {
        if (random() < 0.55) nearShapes.push(<Rect key={`w${nearShapes.length}`} x={wx} y={wy} width={3} height={3} fill="#D7E3EE" opacity={0.75} />);
      }
    }
    x += w + random() * 10;
  }
  const result = { far: <G>{farShapes}</G>, near: <G>{nearShapes}</G> };
  skylineCache.set(key, result);
  return result;
}

/** The whole road scene for one frame. Not memoised: the run mutates one state object, so every frame must redraw. */
export function DanfoScene({ state, width, height }: { state: DanfoState; width: number; height: number }) {
  const view = makeView(width, height, state.ride === 'danfo' ? DRIVE_BACK : CAMERA_BACK);
  const elements: { z: number; shapes: ReactElement[] }[] = [];
  const nearZ = -view.back + 0.35;

  // Verges, pavements, road.
  const quad = (x1: number, x2: number, z1: number, z2: number) => pts([project(view, x1, 0, z1), project(view, x2, 0, z1), project(view, x2, 0, z2), project(view, x1, 0, z2)]);
  const ground: ReactElement[] = [];
  for (const side of [-1, 1]) {
    const inner = side * (ROAD_HALF + 0.18);
    const outer = side * (ROAD_HALF + 1.5);
    ground.push(<Polygon key={`pv${side}`} points={quad(inner, outer, FAR, nearZ)} fill="#B4B8BE" />);
    ground.push(<Polygon key={`fc${side}`} points={quad(outer, side * (ROAD_HALF + 4.6), FAR, nearZ)} fill="#8E949C" />);
  }
  ground.push(<Polygon key="road" points={quad(-ROAD_HALF, ROAD_HALF, FAR, nearZ)} fill="url(#asphalt)" />);

  // Lane dashes, kerb stripes and paving joints scroll with the distance run. Each colour is one
  // shape, so the road costs a few shapes a frame instead of over a hundred.
  const offset = state.distance % 4;
  let dashes = '';
  let kerbPaint = '';
  let kerbDark = '';
  let joints = '';
  for (let z = -offset + 70; z > nearZ + 0.15; z -= 4) {
    const z2 = Math.max(z - 2, nearZ);
    const quadPath = (x1: number, x2: number, za: number, zb: number) => outline([project(view, x1, 0, za), project(view, x2, 0, za), project(view, x2, 0, zb), project(view, x1, 0, zb)]);
    for (const lx of [-LANE_WIDTH / 2, LANE_WIDTH / 2]) dashes += quadPath(lx - 0.05, lx + 0.05, z, z2);
    for (const side of [-1, 1]) {
      const ox = side * ROAD_HALF;
      const z3 = Math.max(z2 - 2, nearZ);
      kerbPaint += quadPath(ox - 0.18, ox + 0.18, z, z2);
      kerbDark += quadPath(ox - 0.18, ox + 0.18, z2, z3);
      const a = project(view, side * (ROAD_HALF + 0.18), 0, z);
      const b = project(view, side * (ROAD_HALF + 1.5), 0, z);
      joints += `M${a.sx.toFixed(1)} ${a.sy.toFixed(1)}L${b.sx.toFixed(1)} ${b.sy.toFixed(1)}`;
    }
  }
  ground.push(
    <Path key="dashes" d={dashes} fill="#EDEDED" />,
    <Path key="kerb" d={kerbPaint} fill={gameColors.danfo} />,
    <Path key="kerbDark" d={kerbDark} fill="#141414" />,
    <Path key="joints" d={joints} stroke="#9A9EA5" strokeWidth={1} fill="none" />,
  );

  for (const building of buildingShapes(view, state.distance)) elements.push(building);
  for (const prop of roadsideShapes(view, state.distance)) elements.push(prop);
  for (const obstacle of state.obstacles) {
    if (obstacle.z > FAR || obstacle.z + obstacle.length < -view.back + 0.4) continue;
    // Buses are drawn by their far end so a runner on the roof stays in front.
    elements.push({ z: RIDEABLE.has(obstacle.kind) ? Math.max(obstacle.z, 0.01) : obstacle.z, shapes: obstacleShapes(view, obstacle) });
  }
  for (const pickup of state.pickups) {
    if (pickup.z > FAR || pickup.z < -view.back + 0.6) continue;
    elements.push({ z: pickup.z - 0.01, shapes: pickupShapes(view, pickup, state.time) });
  }
  elements.push(state.ride === 'danfo' ? { z: -BUS_BACK, shapes: playerBusShapes(view, state) } : { z: 0, shapes: runnerShapes(view, state) });
  elements.sort((a, b) => b.z - a.z);

  const horizon = view.horizon;
  const city = skyline(width, height, horizon);
  const drift = -state.runner.x;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2F7FD8" />
          <Stop offset="0.65" stopColor="#8CC3EE" />
          <Stop offset="1" stopColor="#E3EEF6" />
        </LinearGradient>
        <LinearGradient id="asphalt" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#6A6D73" />
          <Stop offset="1" stopColor="#2C2E32" />
        </LinearGradient>
        <LinearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E3EEF6" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#E3EEF6" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={horizon + 1} fill="url(#sky)" />
      <Circle cx={width * 0.8} cy={horizon * 0.42} r={horizon * 0.15} fill="#FFF3C4" opacity={0.3} />
      <Circle cx={width * 0.8} cy={horizon * 0.42} r={horizon * 0.09} fill="#FFF8DC" />
      <G transform={`translate(${(drift * 4).toFixed(1)} 0)`}>{city.far}</G>
      <G transform={`translate(${(drift * 10).toFixed(1)} 0)`}>{city.near}</G>
      <Rect x={0} y={horizon} width={width} height={height - horizon} fill="#5E8C46" />
      {ground.map((shape, i) => (
        <Fragment key={`g${i}`}>{shape}</Fragment>
      ))}
      <Rect x={0} y={horizon - 2} width={width} height={height * 0.06} fill="url(#haze)" />
      {/* Each object keyed by its own first shape, so objects that swap places in the draw order are moved, not rebuilt. */}
      {elements.map((element, i) => (
        <Fragment key={`e${element.shapes[0]?.key ?? i}`}>{element.shapes}</Fragment>
      ))}
    </Svg>
  );
}

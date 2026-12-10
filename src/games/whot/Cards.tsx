import { memo } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Pattern, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';

import type { Card, Shape } from './engine';

/** Whot cards: deep maroon print on cream, like the cards sold in every Nigerian market. */
export const WHOT_INK = '#8E1B2C';
const CREAM = '#FBF3E4';

/** One shape drawn in a box of size `s` centred on (x, y). */
export function ShapeGlyph({ shape, x, y, s, color = WHOT_INK }: { shape: Shape; x: number; y: number; s: number; color?: string }) {
  const h = s / 2;
  switch (shape) {
    case 'circle':
      return <Circle cx={x} cy={y} r={h * 0.92} fill={color} />;
    case 'triangle':
      return <Polygon points={`${x},${y - h} ${x + h},${y + h * 0.8} ${x - h},${y + h * 0.8}`} fill={color} />;
    case 'cross': {
      const t = h * 0.34;
      return (
        <Path
          d={`M${x - t} ${y - h} H${x + t} V${y - t} H${x + h} V${y + t} H${x + t} V${y + h} H${x - t} V${y + t} H${x - h} V${y - t} H${x - t} Z`}
          fill={color}
        />
      );
    }
    case 'square':
      return <Rect x={x - h * 0.85} y={y - h * 0.85} width={h * 1.7} height={h * 1.7} fill={color} />;
    case 'star': {
      const points = Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 === 0 ? h : h * 0.42;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        return `${x + Math.cos(a) * r},${y + Math.sin(a) * r}`;
      }).join(' ');
      return <Polygon points={points} fill={color} />;
    }
    case 'whot':
    default:
      return (
        <SvgText x={x} y={y + s * 0.18} fontSize={s * 0.5} fontWeight="900" fill={color} textAnchor="middle">
          WHOT
        </SvgText>
      );
  }
}

interface CardFaceProps {
  card: Card;
  width: number;
  /** Shape called with a Whot 20 on top of the pile, shown on the card. */
  called?: Shape | null;
}

/** Face of a Whot card, drawn so it stays crisp at any size. */
export const CardFace = memo(function CardFace({ card, width, called }: CardFaceProps) {
  const height = width * 1.42;
  const r = width * 0.1;
  const corner = width * 0.2;
  const label = String(card.number);
  return (
    <Svg width={width} height={height}>
      <Rect x={0.5} y={0.5} width={width - 1} height={height - 1} rx={r} fill={CREAM} stroke="#00000022" />
      <Rect x={width * 0.06} y={width * 0.06} width={width * 0.88} height={height - width * 0.12} rx={r * 0.7} fill="none" stroke={WHOT_INK} strokeWidth={1} opacity={0.35} />
      <SvgText x={width * 0.14} y={corner + width * 0.04} fontSize={corner} fontWeight="800" fill={WHOT_INK}>
        {label}
      </SvgText>
      <G rotation={180} origin={`${width / 2}, ${height / 2}`}>
        <SvgText x={width * 0.14} y={corner + width * 0.04} fontSize={corner} fontWeight="800" fill={WHOT_INK}>
          {label}
        </SvgText>
      </G>
      {card.shape === 'whot' ? (
        <>
          <SvgText x={width / 2} y={height * 0.47} fontSize={width * 0.25} fontWeight="900" fill={WHOT_INK} textAnchor="middle">
            WHOT
          </SvgText>
          {called ? (
            <ShapeGlyph shape={called} x={width / 2} y={height * 0.68} s={width * 0.3} />
          ) : (
            <SvgText x={width / 2} y={height * 0.7} fontSize={width * 0.2} fontWeight="800" fill={WHOT_INK} textAnchor="middle">
              20
            </SvgText>
          )}
        </>
      ) : (
        <>
          <ShapeGlyph shape={card.shape} x={width / 2} y={height / 2} s={width * 0.5} />
          {card.shape === 'star' ? (
            <SvgText x={width / 2} y={height / 2 + width * 0.07} fontSize={width * 0.15} fontWeight="900" fill={CREAM} textAnchor="middle">
              {label}
            </SvgText>
          ) : null}
        </>
      )}
    </Svg>
  );
});

/** Back of a card: maroon with a woven cream pattern. */
export const CardBack = memo(function CardBack({ width }: { width: number }) {
  const height = width * 1.42;
  const tile = Math.max(6, width / 6);
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="whotBack" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#A3283A" />
          <Stop offset="1" stopColor="#5E0F1C" />
        </LinearGradient>
        <Pattern id="whotWeave" width={tile} height={tile} patternUnits="userSpaceOnUse">
          <Path d={`M0 ${tile / 2} L${tile / 2} 0 L${tile} ${tile / 2} L${tile / 2} ${tile} Z`} fill="none" stroke={CREAM} strokeWidth={0.8} opacity={0.35} />
        </Pattern>
      </Defs>
      <Rect x={0.5} y={0.5} width={width - 1} height={height - 1} rx={width * 0.1} fill="url(#whotBack)" stroke="#00000033" />
      <Rect x={width * 0.08} y={width * 0.08} width={width * 0.84} height={height - width * 0.16} rx={width * 0.07} fill="url(#whotWeave)" />
      <Rect x={width * 0.18} y={height / 2 - width * 0.16} width={width * 0.64} height={width * 0.32} rx={width * 0.06} fill={CREAM} />
      <SvgText x={width / 2} y={height / 2 + width * 0.08} fontSize={width * 0.2} fontWeight="900" fill={WHOT_INK} textAnchor="middle">
        WHOT
      </SvgText>
    </Svg>
  );
});

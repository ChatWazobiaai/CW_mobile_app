import { Camera, ChevronUp, Lock, Mic, Phone, Video, Volume2, type LucideIcon, Contact } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

export type FloatingAction = 'voiceCall' | 'videoCall' | 'speaker' | 'camera' | 'contact';

/** Frosted, see-through look for switches that are off. */
const GLASS_FILL = 'rgba(255,255,255,0.12)';
const GLASS_EDGE = 'rgba(255,255,255,0.28)';

export interface FloatingItem<A extends string = string> {
  action: A;
  icon: LucideIcon;
  /** danger: a red petal, for actions like ending a call. accept: a green one. */
  tone?: 'danger' | 'accept';
  /** A switch such as speaker or mute: on is solid white, off is clear frosted glass. Leave out for plain actions. */
  active?: boolean;
}

interface FloatingMenuProps<A extends string = FloatingAction> {
  /** 0..5 from the "Preference Size" setting. */
  size: number;
  labels: Record<A | 'open' | 'close', string>;
  onAction: (action: A) => void;
  /** Petals, start of the arc to its end. Defaults to the chat's call, speaker and camera actions. */
  items?: FloatingItem<A>[];
  /** Icon on the round button. Defaults to a microphone. */
  icon?: LucideIcon;
  /** Actions that leave the fan open after a tap, such as toggles. */
  keepOpen?: (action: A) => boolean;
  /** Area the button may be dragged within. Omit for a fixed preview with the fan shown. */
  bounds?: { width: number; height: number };
  /** Press and hold the button (instead of tapping it): called when the hold starts. */
  onHoldStart?: () => void;
  /** The hold ended: released normally, or cancelled when the system took the touch away. */
  onHoldEnd?: (cancelled: boolean) => void;
  /** Slide up (or tap the lock) while holding: the hold continues hands-free. */
  onHoldLock?: () => void;
  /** Label on the lock shown above the button while holding. */
  lockLabel?: string;
}

/** How far up the finger slides, while holding, to lock the recording. */
const LOCK_DISTANCE = 56;

/** How long a press must last before it counts as a hold rather than a tap. */
const HOLD_MS = 280;

/** Petals from the start of the arc to its end (left to right when the fan opens upwards). */
const CHAT_ITEMS: FloatingItem<FloatingAction>[] = [
  { action: 'voiceCall', icon: Phone },
  { action: 'videoCall', icon: Video },
  { action: 'speaker', icon: Volume2 },
  { action: 'camera', icon: Camera },
  { action: 'contact', icon: Contact },
];

/** Red for ending a call, so it reads at a glance. */
const DANGER = '#E5383B';

const MARGIN = 12;
const SPAN = 150;
/** Degrees left empty between neighbouring petals. */
const PETAL_GAP = 4;
/** Finger travel below this is a tap; anything more is a drag. */
const TAP_SLOP = 6;

export function floatingMenuDiameter(size: number): number {
  return 56 + Math.min(5, Math.max(0, size)) * 6;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const rad = (degrees: number) => (degrees * Math.PI) / 180;

interface FanLayout {
  span: number;
  inner: number;
  outer: number;
}

/**
 * Ring size for a button of this diameter and an arc of `span` degrees. A narrower arc moves the
 * ring outwards so every petal keeps room for its icon.
 */
function layoutOf(diameter: number, span: number, count: number): FanLayout {
  const inner = diameter / 2 + 8;
  const thickness = Math.max(40, diameter * 0.72);
  const petal = rad(span / count - PETAL_GAP);
  /** Width a petal needs across its middle. */
  const across = 50;
  const middle = Math.max(inner + thickness / 2, across / petal);
  return { span, inner: middle - thickness / 2, outer: middle + thickness / 2 };
}

const boxOf = (layout: FanLayout) => layout.outer * 2 + 8;

/** An annular sector from `from` to `to` degrees (from > to), centred on (c, c). */
function sectorPath(c: number, inner: number, outer: number, from: number, to: number): string {
  const point = (r: number, a: number) => `${(c + r * Math.cos(rad(a))).toFixed(2)} ${(c - r * Math.sin(rad(a))).toFixed(2)}`;
  return [
    `M ${point(outer, from)}`,
    `A ${outer} ${outer} 0 0 1 ${point(outer, to)}`,
    `L ${point(inner, to)}`,
    `A ${inner} ${inner} 0 0 0 ${point(inner, from)}`,
    'Z',
  ].join(' ');
}

/**
 * Where the fan opens for a button centred at (cx, cy): upwards unless the button is near the top,
 * with the button nudged away from the edges just far enough for the whole arc to fit.
 */
function placeFan(layout: FanLayout, diameter: number, cx: number, cy: number, width: number, height: number) {
  const edge = 4;
  const x = clamp(cx, layout.outer + edge, Math.max(layout.outer + edge, width - layout.outer - edge));
  const lowest = height - MARGIN - diameter / 2;
  if (cy - layout.outer >= edge) return { x, y: cy, direction: 90 };
  // Near the top: open downwards if that fits, otherwise move down until opening upwards fits.
  if (cy + layout.outer <= height - edge) return { x, y: cy, direction: -90 };
  return { x, y: Math.min(lowest, layout.outer + edge), direction: 90 };
}

function Fab({ diameter, icon: Icon }: { diameter: number; icon: LucideIcon }) {
  const inner = diameter * 0.74;
  return (
    <View style={[styles.fab, { width: diameter, height: diameter, borderRadius: diameter / 2 }]}>
      <View style={[styles.fabInner, { width: inner, height: inner, borderRadius: inner / 2 }]}>
        <Icon size={diameter * 0.36} color={colors.white} strokeWidth={2.2} />
      </View>
    </View>
  );
}

/**
 * The fan of four petals around the button. It sits in a square centred on the button, so each
 * petal can unfold by rotating around the button's centre.
 */
function Fan({
  items,
  layout,
  direction,
  progress,
  labels,
  onChoose,
}: {
  items: FloatingItem[];
  layout: FanLayout;
  direction: number;
  progress: Animated.Value[];
  labels: Record<string, string>;
  onChoose?: (action: string) => void;
}) {
  const { span, inner, outer } = layout;
  const petal = span / items.length;
  const box = boxOf(layout);
  const c = box / 2;
  const button = outer - inner;
  const iconRadius = (inner + outer) / 2;

  return (
    <>
      {items.map((item, index) => {
        const from = direction + span / 2 - index * petal - PETAL_GAP / 2;
        const to = from - petal + PETAL_GAP;
        const middle = (from + to) / 2;
        // Folded, every petal lies on the fan's centre line; open, it rotates out to its own place.
        const folded = middle - direction;
        const value = progress[index]!;
        const Icon = item.icon;
        // An off switch shows the call through it, like liquid glass.
        const glass = !item.tone && item.active === false;
        return (
          <Animated.View
            key={item.action}
            pointerEvents="box-none"
            style={[
              styles.petalLayer,
              { width: box, height: box },
              {
                opacity: value.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { rotate: value.interpolate({ inputRange: [0, 1], outputRange: [`${folded}deg`, '0deg'] }) },
                  { scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) },
                ],
              },
            ]}
          >
            <Svg width={box} height={box} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Path
                d={sectorPath(c, inner + 2, outer - 2, from, to)}
                fill={item.tone === 'danger' ? DANGER : item.tone === 'accept' ? colors.switchOn : glass ? GLASS_FILL : colors.white}
                stroke={glass ? GLASS_EDGE : colors.surfaceRaised}
                strokeWidth={3}
                strokeLinejoin="round"
              />
            </Svg>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={labels[item.action]}
              disabled={!onChoose}
              onPress={() => onChoose?.(item.action)}
              hitSlop={6}
              style={({ pressed }) => [
                styles.petalButton,
                {
                  width: button,
                  height: button,
                  borderRadius: button / 2,
                  left: c + iconRadius * Math.cos(rad(middle)) - button / 2,
                  top: c - iconRadius * Math.sin(rad(middle)) - button / 2,
                },
                glass ? styles.petalGlass : null,
                pressed && !item.tone && !glass ? styles.petalPressed : null,
                pressed && (item.tone || glass) ? styles.petalTonePressed : null,
              ]}
            >
              {glass ? <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" /> : null}
              <Icon size={Math.min(24, button * 0.5)} color={item.tone || glass ? colors.pureWhite : colors.black} strokeWidth={2.2} />
            </Pressable>
          </Animated.View>
        );
      })}
    </>
  );
}

/**
 * Round floating button (chat and calls screens). Drag it anywhere inside `bounds`; a tap (a touch
 * that does not travel) fans out its actions in an arc that opens towards free space.
 */
export function FloatingMenu<A extends string = FloatingAction>({ size, labels, onAction, bounds, items: given, icon = Mic, keepOpen, onHoldStart, onHoldEnd, onHoldLock, lockLabel }: FloatingMenuProps<A>) {
  const items = (given ?? CHAT_ITEMS) as FloatingItem[];
  const diameter = floatingMenuDiameter(size);
  const [open, setOpen] = useState(false);
  /** True while the fan is on screen, including its closing animation. */
  const [shown, setShown] = useState(!bounds);
  /** Offset from the resting place in the bottom-right corner; zero or negative. */
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const position = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const progress = useRef(items.map(() => new Animated.Value(bounds ? 0 : 1))).current;
  // Buttons can be added later (a call's Add person); each new one needs its own animation, shown as the
  // others are, or the fan would read an animation that isn't there.
  while (progress.length < items.length) {
    const shown = progress[0] as unknown as { __getValue?: () => number } | undefined;
    progress.push(new Animated.Value(shown?.__getValue?.() ?? (bounds ? 0 : 1)));
  }

  const hold = useRef<{ timer: ReturnType<typeof setTimeout> | null; active: boolean; locked: boolean }>({ timer: null, active: false, locked: false });
  const holdScale = useRef(new Animated.Value(1)).current;
  const holdHandlers = useRef({ onHoldStart, onHoldEnd, onHoldLock });
  holdHandlers.current = { onHoldStart, onHoldEnd, onHoldLock };
  /** Drawn while the button is held, so the lock can appear above it. */
  const [holding, setHolding] = useState(false);
  const [nearLock, setNearLock] = useState(false);
  const endHold = (cancelled: boolean): boolean => {
    if (hold.current.timer) clearTimeout(hold.current.timer);
    hold.current.timer = null;
    if (!hold.current.active) return false;
    hold.current.active = false;
    setHolding(false);
    setNearLock(false);
    Animated.spring(holdScale, { toValue: 1, useNativeDriver: true, bounciness: 6 }).start();
    holdHandlers.current.onHoldEnd?.(cancelled);
    return true;
  };
  const endHoldRef = useRef(endHold);
  endHoldRef.current = endHold;
  /** Keeps recording without the finger: the hold ends quietly and the owner takes over. */
  const lockHold = () => {
    if (!hold.current.active) return;
    hold.current.active = false;
    // The finger is still down; its release must not count as a tap or a drag.
    hold.current.locked = true;
    setHolding(false);
    setNearLock(false);
    Animated.spring(holdScale, { toValue: 1, useNativeDriver: true, bounciness: 6 }).start();
    holdHandlers.current.onHoldLock?.();
  };
  const lockHoldRef = useRef(lockHold);
  lockHoldRef.current = lockHold;
  useEffect(() => () => void endHoldRef.current(true), []);

  const latest = useRef({ offset, width: 0, height: 0, diameter });
  latest.current = { offset, width: bounds?.width ?? 0, height: bounds?.height ?? 0, diameter };

  const width = bounds?.width ?? 0;
  const height = bounds?.height ?? 0;

  // Keep the button inside the area when it shrinks (keyboard) or the size setting changes.
  useEffect(() => {
    if (!width || !height) return;
    setOffset((current) => {
      const x = clamp(current.x, -Math.max(0, width - diameter - MARGIN * 2), 0);
      const y = clamp(current.y, -Math.max(0, height - diameter - MARGIN * 2), 0);
      if (x === current.x && y === current.y) return current;
      position.setValue({ x, y });
      return { x, y };
    });
  }, [diameter, height, position, width]);

  // While open the button may sit nudged in from the edges so the whole fan fits around it.
  const fabLeftNow = width - MARGIN - diameter + offset.x;
  const fabTopNow = height - MARGIN - diameter + offset.y;
  const openSpot = placeFan(layoutOf(diameter, SPAN, items.length), diameter, fabLeftNow + diameter / 2, fabTopNow + diameter / 2, width, height);
  const shiftX = openSpot.x - (fabLeftNow + diameter / 2);
  const shiftY = openSpot.y - (fabTopNow + diameter / 2);

  useEffect(() => {
    if (!bounds) return;
    const target = open ? { x: offset.x + shiftX, y: offset.y + shiftY } : offset;
    Animated.spring(position, { toValue: target, useNativeDriver: true, stiffness: 260, damping: 22 }).start();
    // Only opening and closing move the button; dragging moves it on its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Unfold the petals one after another; fold them back together, then take the fan away.
  useEffect(() => {
    if (!bounds) return;
    if (open) {
      setShown(true);
      Animated.stagger(
        45,
        progress.map((value) => Animated.spring(value, { toValue: 1, useNativeDriver: true, stiffness: 220, damping: 16, mass: 0.8 })),
      ).start();
      return;
    }
    Animated.parallel(
      progress.map((value) =>
        Animated.timing(value, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ),
    ).start(({ finished }) => {
      if (finished) setShown(false);
    });
    // `bounds` only switches between preview and live use, which never happens on one instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, progress]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => !hold.current.active,
        onPanResponderGrant: () => {
          if (!holdHandlers.current.onHoldStart) return;
          hold.current.timer = setTimeout(() => {
            hold.current.timer = null;
            hold.current.active = true;
            setOpen(false);
            setHolding(true);
            Animated.spring(holdScale, { toValue: 1.18, useNativeDriver: true, bounciness: 8 }).start();
            holdHandlers.current.onHoldStart?.();
          }, HOLD_MS);
        },
        onPanResponderMove: (_, gesture) => {
          // Holding to record: the button stays put; sliding up onto the lock keeps it going.
          if (hold.current.locked) return;
          if (hold.current.active) {
            if (!holdHandlers.current.onHoldLock) return;
            if (gesture.dy <= -LOCK_DISTANCE) lockHoldRef.current();
            else setNearLock(gesture.dy <= -LOCK_DISTANCE / 2);
            return;
          }
          if (Math.abs(gesture.dx) <= TAP_SLOP && Math.abs(gesture.dy) <= TAP_SLOP) return;
          if (hold.current.timer) clearTimeout(hold.current.timer);
          hold.current.timer = null;
          setOpen(false);
          const start = latest.current.offset;
          position.setValue({ x: start.x + gesture.dx, y: start.y + gesture.dy });
        },
        onPanResponderRelease: (_, gesture) => {
          if (hold.current.locked) {
            hold.current.locked = false;
            return;
          }
          if (endHoldRef.current(false)) return;
          const { offset: start, width: w, height: h, diameter: d } = latest.current;
          if (Math.abs(gesture.dx) <= TAP_SLOP && Math.abs(gesture.dy) <= TAP_SLOP) {
            // The open/close effect moves the button to where the fan fits, and back.
            setOpen((value) => !value);
            return;
          }
          const x = clamp(start.x + gesture.dx, -Math.max(0, w - d - MARGIN * 2), 0);
          const y = clamp(start.y + gesture.dy, -Math.max(0, h - d - MARGIN * 2), 0);
          setOffset({ x, y });
          Animated.spring(position, { toValue: { x, y }, useNativeDriver: true, bounciness: 4 }).start();
        },
        onPanResponderTerminate: () => {
          if (hold.current.locked) {
            hold.current.locked = false;
            return;
          }
          endHoldRef.current(true);
          position.setValue(latest.current.offset);
        },
      }),
    [position],
  );

  const choose = (action: string) => {
    if (!keepOpen?.(action as A)) setOpen(false);
    onAction(action as A);
  };

  if (!bounds) {
    // Settings preview: the button with its fan open above it, nothing interactive.
    const layout = layoutOf(diameter, SPAN, items.length);
    const box = boxOf(layout);
    return (
      <View style={{ width: box, height: box / 2 + diameter / 2 + 8 }} pointerEvents="none">
        <View style={[styles.previewFan, { width: box, height: box }]}>
          <Fan items={items} layout={layout} direction={90} progress={progress} labels={labels} />
          <View style={styles.previewFab}>
            <Fab diameter={diameter} icon={icon} />
          </View>
        </View>
      </View>
    );
  }

  const fabLeft = width - MARGIN - diameter + offset.x;
  const fabTop = height - MARGIN - diameter + offset.y;
  const cx = fabLeft + diameter / 2;
  const cy = fabTop + diameter / 2;
  const layout = layoutOf(diameter, SPAN, items.length);
  const spot = placeFan(layout, diameter, cx, cy, width, height);
  const box = boxOf(layout);

  return (
    <>
      {open ? (
        <Pressable accessibilityLabel={labels.close} style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
      ) : null}
      {shown ? (
        <View pointerEvents="box-none" style={[styles.fanLayer, { left: spot.x - box / 2, top: spot.y - box / 2, width: box, height: box }]}>
          <Fan items={items} layout={layout} direction={spot.direction} progress={progress} labels={labels} onChoose={choose} />
        </View>
      ) : null}
      {holding && onHoldLock ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.lockLayer, { bottom: MARGIN + diameter + 14, transform: position.getTranslateTransform() }]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={lockLabel}
            onPress={() => lockHoldRef.current()}
            style={[styles.lock, { width: diameter }, nearLock ? styles.lockNear : null]}
          >
            <ChevronUp size={18} color={nearLock ? colors.black : colors.white} />
            <Lock size={20} color={nearLock ? colors.black : colors.white} />
          </Pressable>
        </Animated.View>
      ) : null}
      <Animated.View
        {...responder.panHandlers}
        accessible
        accessibilityRole="button"
        accessibilityLabel={open ? labels.close : labels.open}
        accessibilityState={{ expanded: open }}
        onAccessibilityTap={() => setOpen((value) => !value)}
        style={[styles.floating, { transform: [...position.getTranslateTransform(), { scale: holdScale }] }]}
      >
        <Fab diameter={diameter} icon={icon} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', right: MARGIN, bottom: MARGIN },
  fab: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceRaised,
  },
  fabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  fanLayer: { position: 'absolute' },
  lockLayer: { position: 'absolute', right: MARGIN },
  lock: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceRaised,
  },
  lockNear: { backgroundColor: colors.pureWhite, borderColor: colors.pureWhite },
  petalLayer: { position: 'absolute', left: 0, top: 0 },
  petalButton: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  petalPressed: { backgroundColor: colors.chatField },
  petalTonePressed: { opacity: 0.7 },
  petalGlass: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: GLASS_EDGE },
  previewFan: { position: 'absolute', left: 0, top: 0 },
  previewFab: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

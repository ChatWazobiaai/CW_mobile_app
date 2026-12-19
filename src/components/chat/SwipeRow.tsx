import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { MediumText } from '@/components/ui/Text';
import { colors } from '@/theme';

export interface SwipeAction {
  key: string;
  label: string;
  icon: LucideIcon;
  /** danger: red, for Delete. */
  tone?: 'danger';
  /** Background of its circle; by default each kind of action has its own (see ACTION_COLORS). */
  color?: string;
  onPress: () => void;
}

const ACTION_WIDTH = 80;

/** Each kind of action has its own colour, so they read apart at a glance. */
const ACTION_COLORS: Record<string, string> = {
  pin: '#2F80ED',
  fav: '#E0A100',
  hide: '#6E6E73',
  mute: '#7B61FF',
  block: '#F2711C',
  unblock: '#F2711C',
  report: '#C2185B',
  delete: '#E5383B',
};
const DEFAULT_ACTION_COLOR = '#3A3A3C';
/** How far a finger must move sideways before the row takes the gesture from the list's scroll. */
const SLOP = 12;

/**
 * A list row you can slide sideways: swipe right to show `left` actions, swipe left for `right` ones.
 * Built on React Native's own touch handling, so it needs no native module.
 */
export function SwipeRow({
  left,
  right,
  open,
  onOpenChange,
  children,
}: {
  left: SwipeAction[];
  right: SwipeAction[];
  /** Which side is open; one row open at a time is kept by the list. */
  open: 'left' | 'right' | null;
  onOpenChange: (side: 'left' | 'right' | null) => void;
  children: ReactNode;
}) {
  const leftWidth = left.length * ACTION_WIDTH;
  const rightWidth = right.length * ACTION_WIDTH;
  const offset = useRef(new Animated.Value(0)).current;
  const resting = useRef(0);
  const latest = useRef({ leftWidth, rightWidth, onOpenChange });
  useEffect(() => {
    latest.current = { leftWidth, rightWidth, onOpenChange };
  });

  // The list closed this row (another one opened, or an action ran): slide back.
  useEffect(() => {
    const target = open === 'left' ? leftWidth : open === 'right' ? -rightWidth : 0;
    resting.current = target;
    Animated.spring(offset, { toValue: target, useNativeDriver: true, friction: 9, tension: 80 }).start();
  }, [leftWidth, offset, open, rightWidth]);

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > SLOP && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_event, gesture) => {
        const { leftWidth: maxRight, rightWidth: maxLeft } = latest.current;
        const next = Math.max(-maxLeft - 24, Math.min(maxRight + 24, resting.current + gesture.dx));
        offset.setValue(next);
      },
      onPanResponderRelease: (_event, gesture) => {
        const { leftWidth: maxRight, rightWidth: maxLeft, onOpenChange: change } = latest.current;
        const position = resting.current + gesture.dx;
        // A quick flick counts as much as a long drag.
        const flick = Math.abs(gesture.vx) > 0.5 ? Math.sign(gesture.vx) : 0;
        let side: 'left' | 'right' | null = null;
        if (maxRight > 0 && (position > maxRight / 2 || (flick > 0 && position > 0))) side = 'left';
        else if (maxLeft > 0 && (position < -maxLeft / 2 || (flick < 0 && position < 0))) side = 'right';
        const target = side === 'left' ? maxRight : side === 'right' ? -maxLeft : 0;
        resting.current = target;
        Animated.spring(offset, { toValue: target, useNativeDriver: true, friction: 9, tension: 80 }).start();
        change(side);
      },
      onPanResponderTerminate: () => {
        Animated.spring(offset, { toValue: resting.current, useNativeDriver: true }).start();
      },
    }),
  ).current;

  const run = (action: SwipeAction) => {
    onOpenChange(null);
    action.onPress();
  };

  // Only the side being uncovered shows: with several buttons a side, the row slides far enough to
  // uncover the other side's buttons too, and the two sets would overlap.
  const leftShown = offset.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const rightShown = offset.interpolate({ inputRange: [-1, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const renderActions = (actions: SwipeAction[], side: 'left' | 'right') => (
    <Animated.View
      // The side not open lies invisibly over the other one: it must not catch its taps.
      pointerEvents={open === side ? 'box-none' : 'none'}
      style={[styles.actions, side === 'left' ? styles.actionsLeft : styles.actionsRight, { opacity: side === 'left' ? leftShown : rightShown }]}
    >
      {actions.map((action) => {
        const Icon = action.icon;
        const background = action.color ?? ACTION_COLORS[action.key] ?? (action.tone === 'danger' ? ACTION_COLORS.delete : DEFAULT_ACTION_COLOR);
        return (
          <Pressable
            key={action.key}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={() => run(action)}
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={[styles.actionIcon, { backgroundColor: background }]}>
              <Icon size={20} color={colors.pureWhite} />
            </View>
            <MediumText fontSize={11} color={colors.white} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.actionLabel}>
              {action.label}
            </MediumText>
          </Pressable>
        );
      })}
    </Animated.View>
  );

  return (
    <View style={styles.root}>
      {left.length ? renderActions(left, 'left') : null}
      {right.length ? renderActions(right, 'right') : null}
      <Animated.View style={[styles.front, { transform: [{ translateX: offset }] }]} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden' },
  front: { backgroundColor: colors.black },
  actions: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center' },
  actionsLeft: { justifyContent: 'flex-start' },
  actionsRight: { justifyContent: 'flex-end' },
  action: { width: ACTION_WIDTH, alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { width: ACTION_WIDTH - 8, textAlign: 'center' },
});

import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { MediumText } from '@/components/ui';
import { colors } from '@/theme';

export interface SwipeAction {
  key: string;
  label: string;
  icon: LucideIcon;
  /** danger: red, for Delete. */
  tone?: 'danger';
  onPress: () => void;
}

const ACTION_WIDTH = 78;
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

  const renderActions = (actions: SwipeAction[], side: 'left' | 'right') => (
    <View style={[styles.actions, side === 'left' ? styles.actionsLeft : styles.actionsRight]}>
      {actions.map((action) => {
        const Icon = action.icon;
        const danger = action.tone === 'danger';
        return (
          <Pressable
            key={action.key}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={() => run(action)}
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={[styles.actionIcon, danger ? styles.dangerIcon : null]}>
              <Icon size={20} color={danger ? colors.pureWhite : colors.black} />
            </View>
            <MediumText fontSize={12} color={colors.white} numberOfLines={1}>
              {action.label}
            </MediumText>
          </Pressable>
        );
      })}
    </View>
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
  dangerIcon: { backgroundColor: '#E5383B' },
});

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

/** Emoji pieces: a pictograph with its skin tone, variation selector and joined parts (👩‍👩‍👧). */
/** Reactions on messages I received are black; on my own messages they are white. */
const REACTION_DARK = colors.black;

const EMOJI_CLUSTER = /\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|️|⃣)*(?:‍\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|️)*)*|\p{Regional_Indicator}{2}/gu;

/** The emoji of a message made of nothing else (spaces aside), up to `max`; null when it has words too. */
export function emojiOnly(text: string, max = 6): string[] | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const pieces = trimmed.match(EMOJI_CLUSTER) ?? [];
  const leftover = trimmed.replace(EMOJI_CLUSTER, '').replace(/[\s️‍]/g, '');
  if (leftover.length > 0 || pieces.length === 0 || pieces.length > max) return null;
  return pieces;
}

/** Pops in with an overshoot, then keeps a gentle motion going (all on the native thread). */
function useLively(delay: number, idle: 'bob' | 'wiggle') {
  const [enter] = useState(() => new Animated.Value(0));
  const [loop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const pop = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(enter, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
    ]);
    const idling = Animated.loop(
      Animated.sequence([
        Animated.timing(loop, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(loop, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.delay(idle === 'bob' ? 1800 : 600),
      ]),
    );
    pop.start(() => idling.start());
    return () => {
      pop.stop();
      idling.stop();
    };
  }, [delay, enter, idle, loop]);
  const scale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  const transform =
    idle === 'bob'
      ? [{ scale }, { translateY: loop.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }]
      : [
          { scale: Animated.multiply(scale, loop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] })) },
          { rotate: loop.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '-9deg', '7deg'] }) },
        ];
  return { opacity: enter, transform };
}

/**
 * One reaction on a bubble: a round green bubble with two small dots trailing toward the message,
 * like a thought. It pops in and gently bobs. `onMine` puts the trail on the left (my messages sit
 * on the right, so their reaction hangs off the top-left corner).
 */
export function ReactionBadge({ emoji, count, onMine, index }: { emoji: string; count: number; onMine: boolean; index: number }) {
  const lively = useLively(index * 90, 'bob');
  const side = onMine ? styles.trailLeft : styles.trailRight;
  return (
    <Animated.View style={[styles.reaction, lively]}>
      <View style={[styles.bubble, onMine ? styles.bubbleMine : null]}>
        <Text style={styles.reactionEmoji} allowFontScaling={false}>
          {emoji}
        </Text>
        {count > 1 ? <Text style={[styles.reactionCount, onMine ? styles.countMine : null]}>{count}</Text> : null}
      </View>
      <View style={[styles.dotBig, side, onMine ? styles.dotBigLeft : styles.dotBigRight, onMine ? styles.bubbleMine : null]} />
      <View style={[styles.dotSmall, side, onMine ? styles.dotSmallLeft : styles.dotSmallRight, onMine ? styles.bubbleMine : null]} />
    </Animated.View>
  );
}

function BigEmojiPiece({ emoji, size, index }: { emoji: string; size: number; index: number }) {
  const lively = useLively(index * 120, 'wiggle');
  return (
    <Animated.Text style={[{ fontSize: size, lineHeight: size * 1.2 }, lively]} allowFontScaling={false}>
      {emoji}
    </Animated.Text>
  );
}

/** A message that is only emoji: drawn big, each one popping in after the last and wiggling. */
export function BigEmoji({ emoji }: { emoji: string[] }) {
  const size = emoji.length === 1 ? 64 : emoji.length <= 3 ? 48 : 38;
  return (
    <View style={styles.big} accessibilityLabel={emoji.join(' ')}>
      {emoji.map((piece, index) => (
        <BigEmojiPiece key={`${index}${piece}`} emoji={piece} size={size} index={index} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  reaction: { width: 50, height: 52 },
  bubble: {
    minWidth: 44,
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 9,
    backgroundColor: REACTION_DARK,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  // On my own messages the reaction is white, so it stands out against my bubble.
  bubbleMine: { backgroundColor: colors.pureWhite },
  countMine: { color: colors.black },
  reactionEmoji: { fontSize: 24, lineHeight: 29 },
  reactionCount: { fontSize: 12, fontWeight: '700', color: colors.pureWhite },
  trailLeft: {},
  trailRight: {},
  dotBig: { position: 'absolute', width: 11, height: 11, borderRadius: 6, backgroundColor: REACTION_DARK },
  dotBigLeft: { left: 2, top: 36 },
  dotBigRight: { right: 2, top: 36 },
  dotSmall: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: REACTION_DARK },
  dotSmallLeft: { left: -4, top: 47 },
  dotSmallRight: { right: -4, top: 47 },
  big: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 2, paddingVertical: 2 },
});

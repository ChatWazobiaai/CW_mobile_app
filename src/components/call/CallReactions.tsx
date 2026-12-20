import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';

import { getSocket } from '@/services/socket';
import { playSound } from '@/services/sounds';

/** The reactions offered in a call (the server accepts only these). */
export const CALL_REACTIONS = ['❤️', '😂', '👍', '👏', '🔥', '😮', '😢', '🙏'] as const;

interface Floating {
  id: number;
  emoji: string;
  x: number;
}

let lastId = 0;
/** A new id for each floating emoji. */
function newId(): number {
  lastId += 1;
  return lastId;
}

/** My own reactions, shown on my screen at once (the server only sends them to the others). */
const localListeners = new Set<(emoji: string) => void>();

/** Sends a reaction to everyone else in the call and shows it on my screen. */
export function sendCallReaction(callId: string, group: boolean, emoji: string): void {
  localListeners.forEach((listener) => listener(emoji));
  playSound('reactionSend');
  getSocket().emit(group ? 'gcall:reaction' : 'call:reaction', { callId, emoji });
}

/** One emoji rising up the screen, swaying a little, then fading out. */
function Rising({ emoji, x, onDone }: { emoji: string; x: number; onDone: () => void }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(progress, { toValue: 1, duration: 2600, easing: Easing.out(Easing.quad), useNativeDriver: true });
    run.start(() => onDone());
    return () => run.stop();
  }, [onDone, progress]);
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[
        styles.rising,
        {
          left: x,
          opacity: progress.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -420] }) },
            { translateX: progress.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 14, -10, 12, 0] }) },
            { scale: progress.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0.3, 1.3, 1] }) },
          ],
        },
      ]}
    >
      {emoji}
    </Animated.Text>
  );
}

/** Every reaction in the call (mine and the others'), floating up over the call screen. */
export function CallReactionLayer({ callId, group }: { callId: string; group: boolean }) {
  const { width } = useWindowDimensions();
  const [floating, setFloating] = useState<Floating[]>([]);

  useEffect(() => {
    const add = (emoji: string) => {
      const id = newId();
      setFloating((current) => [...current.slice(-20), { id, emoji, x: width * 0.55 + Math.random() * width * 0.3 }]);
    };
    const socket = getSocket();
    const event = group ? 'gcall:reaction' : 'call:reaction';
    const onReaction = (payload: { callId: string; emoji: string }) => {
      if (payload.callId !== callId) return;
      add(payload.emoji);
      playSound('reactionReceive');
    };
    socket.on(event, onReaction);
    localListeners.add(add);
    return () => {
      socket.off(event, onReaction);
      localListeners.delete(add);
    };
  }, [callId, group, width]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {floating.map((item) => (
        <Rising key={item.id} emoji={item.emoji} x={item.x} onDone={() => setFloating((current) => current.filter((entry) => entry.id !== item.id))} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rising: { position: 'absolute', bottom: 140, fontSize: 40 },
});

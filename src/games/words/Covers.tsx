import { Mic } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { BoldText, MediumText } from '@/components/ui';
import { colors, radius } from '@/theme';

import { gameColors } from '../theme';

const BUBBLES = [
  { text: 'Ẹ n lẹ́', top: 14, left: '6%', rotate: '-6deg', tone: gameColors.gold },
  { text: 'Ndeewo', top: 68, left: '10%', rotate: '4deg', tone: gameColors.cream },
  { text: 'Sannu', top: 16, left: '66%', rotate: '5deg', tone: gameColors.cream },
  { text: 'こんにちは', top: 70, left: '62%', rotate: '-4deg', tone: gameColors.gold },
] as const;

/** Say It hub art: a mic with greetings in several languages floating around it. */
export const SayCover = memo(function SayCover({ width, height }: { width: number; height: number }) {
  return (
    <View style={[styles.root, { width, height, backgroundColor: gameColors.lagoon }]}>
      {[78, 58].map((size) => (
        <View key={size} style={[styles.ring, { width: size + 40, height: size + 40, borderRadius: (size + 40) / 2 }]} />
      ))}
      <View style={styles.mic}>
        <Mic size={34} color={colors.black} />
      </View>
      {BUBBLES.map((bubble) => (
        <View key={bubble.text} style={[styles.bubble, { top: bubble.top, left: bubble.left, backgroundColor: bubble.tone, transform: [{ rotate: bubble.rotate }] }]}>
          <BoldText fontSize={14} color={colors.black}>
            {bubble.text}
          </BoldText>
        </View>
      ))}
    </View>
  );
});

const CARDS = [
  { word: 'Omi', meaning: 'Water', rotate: '-10deg', x: -70, tone: gameColors.cream },
  { word: 'Ego', meaning: 'Money', rotate: '8deg', x: 70, tone: gameColors.cream },
  { word: 'Gida', meaning: 'House', rotate: '0deg', x: 0, tone: gameColors.gold },
] as const;

/** Language Builder hub art: a fanned stack of flashcards. */
export const BuilderCover = memo(function BuilderCover({ width, height }: { width: number; height: number }) {
  return (
    <View style={[styles.root, { width, height, backgroundColor: gameColors.matLight }]}>
      {CARDS.map((card) => (
        <View key={card.word} style={[styles.card, { backgroundColor: card.tone, transform: [{ translateX: card.x }, { rotate: card.rotate }] }]}>
          <BoldText fontSize={20} color={colors.black}>
            {card.word}
          </BoldText>
          <MediumText fontSize={11} color="#00000099">
            {card.meaning}
          </MediumText>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ring: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF22' },
  mic: { width: 64, height: 64, borderRadius: 32, backgroundColor: gameColors.gold, alignItems: 'center', justifyContent: 'center' },
  bubble: { position: 'absolute', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  card: {
    position: 'absolute',
    width: 96,
    height: 84,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: '#00000022',
  },
});

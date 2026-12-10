import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { gameColors } from '../theme';
import { DieFace } from './Dice3D';
import { LUDO_COLORS, Pawn } from './Board3D';
import { COLORS } from './engine';

/** Hub art: the four glossy tokens lined up on a tilted strip of board, with a pair of dice. */
export const LudoCover = memo(function LudoCover({ width, height }: { width: number; height: number }) {
  // Small tiles (the hub's grid) keep all four tokens and one die, sized to fit.
  const narrow = width < 240;
  const pawn = narrow ? Math.min(30, (width - 24) / 5.6) : 38;
  const die = narrow ? pawn * 0.8 : 30;
  return (
    <View style={[styles.root, { width, height }]}>
      <View style={[styles.strip, { width: width * 0.84, height: narrow ? 36 : 48, transform: [{ perspective: 500 }, { rotateX: '50deg' }] }]}>
        {COLORS.map((color) => (
          <View key={color} style={[styles.cell, { backgroundColor: LUDO_COLORS[color].base }]} />
        ))}
      </View>
      <View style={[styles.pawns, { gap: narrow ? 4 : 12 }]}>
        {COLORS.map((color) => (
          <Pawn key={color} color={color} width={pawn} />
        ))}
        <View style={[styles.die, { transform: [{ rotate: '-14deg' }] }]}>
          <DieFace value={6} size={die} />
        </View>
        {narrow ? null : (
          <View style={[styles.die, { transform: [{ rotate: '11deg' }] }]}>
            <DieFace value={5} size={die} />
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { backgroundColor: gameColors.mat, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  strip: { position: 'absolute', bottom: 6, height: 48, flexDirection: 'row', borderRadius: 10, overflow: 'hidden', backgroundColor: '#FFF8EC', padding: 4, gap: 4 },
  cell: { flex: 1, borderRadius: 6 },
  pawns: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: -10 },
  die: { marginLeft: 2, marginBottom: 4 },
});

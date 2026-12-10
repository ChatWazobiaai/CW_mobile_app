import { Lock, Star } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { BoldText, MediumText } from '@/components/ui';
import { colors, radius } from '@/theme';

import { gameColors } from './theme';

export function StarsRow({ stars, size = 18, gap = 4 }: { stars: number; size?: number; gap?: number }) {
  return (
    <View style={[styles.stars, { gap }]}>
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          size={size}
          color={n <= stars ? gameColors.gold : colors.gray}
          fill={n <= stars ? gameColors.gold : 'transparent'}
          strokeWidth={2}
        />
      ))}
    </View>
  );
}

interface LevelMapProps {
  unlocked: number;
  stars: Record<number, number>;
  onPick: (level: number) => void;
  header?: React.ReactElement;
}

const COLUMNS = 4;
/** Locked levels shown past the newest open one; the list grows as the player goes. */
const AHEAD = 24;

/** Every level up to the newest unlocked one, then a stretch of locked ones. Levels never end. */
export function LevelMap({ unlocked, stars, onPick, header }: LevelMapProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - 32 - (COLUMNS - 1) * 12) / COLUMNS);
  const levels = useMemo(() => Array.from({ length: unlocked + AHEAD }, (_, i) => i + 1), [unlocked]);
  return (
    <FlatList
      data={levels}
      keyExtractor={(n) => String(n)}
      numColumns={COLUMNS}
      ListHeaderComponent={header}
      columnWrapperStyle={styles.columns}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      initialNumToRender={40}
      renderItem={({ item }) => {
        const open = item <= unlocked;
        const current = item === unlocked;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={open ? t('games.levelN', { level: item }) : t('games.locked', { level: item })}
            disabled={!open}
            onPress={() => onPick(item)}
            style={({ pressed }) => [
              styles.level,
              { width: cell, height: cell + 14 },
              current ? styles.levelCurrent : null,
              !open ? styles.levelLocked : null,
              pressed ? styles.pressed : null,
            ]}
          >
            {open ? (
              <BoldText fontSize={22} color={current ? colors.black : colors.white}>
                {item}
              </BoldText>
            ) : (
              <Lock size={20} color={colors.gray} />
            )}
            {open && !current ? <StarsRow stars={stars[item] ?? 0} size={12} gap={2} /> : null}
            {current ? (
              <MediumText fontSize={11} color={colors.black}>
                {t('games.play')}
              </MediumText>
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: 'row', alignItems: 'center' },
  list: { paddingBottom: 40, gap: 12 },
  columns: { gap: 12 },
  level: {
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  levelCurrent: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  levelLocked: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
});

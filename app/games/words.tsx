import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Layers, Library } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { BoldText, Button, EmptyState, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { BOX_DAYS, useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { ALL_ITEMS, LANGUAGE_NAMES, WORD_LANGUAGES, type WordLanguage } from '@/games/words/data';
import { ListenButton } from '@/games/words/ui';
import { useToast } from '@/providers/ToastProvider';
import { colors, radius } from '@/theme';

/** Every word met in Say It, Language Builder and Danfo Run, with how well it is known. */
export default function WordBankScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ language?: string }>();
  const progress = useGameProgress();
  const initial = (WORD_LANGUAGES as readonly string[]).includes(params.language ?? '') ? (params.language as WordLanguage) : 'all';
  const [filter, setFilter] = useState<WordLanguage | 'all'>(initial);

  const entries = useMemo(
    () =>
      Object.entries(progress?.bank ?? {})
        .filter(([key]) => ALL_ITEMS.has(key))
        .map(([key, entry]) => ({ item: ALL_ITEMS.get(key)!, entry }))
        .sort((a, b) => b.entry.added - a.entry.added),
    [progress?.bank],
  );
  const languages = WORD_LANGUAGES.filter((code) => entries.some(({ item }) => item.language === code));
  const shown = filter === 'all' ? entries : entries.filter(({ item }) => item.language === filter);
  const now = Date.now();
  const due = shown.filter(({ entry }) => entry.due <= now).length;
  const mastered = shown.filter(({ entry }) => entry.box >= 3).length;

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('words.bank.title')} subtitle={t('words.bank.subtitle', { count: shown.length, mastered })} />
      {entries.length === 0 ? (
        <EmptyState icon={<Library size={40} color={colors.gray} />} title={t('words.bank.emptyTitle')} message={t('words.bank.emptyText')} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={({ item }) => item.key}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.chips}>
                {(['all', ...languages] as const).map((code) => (
                  <Pressable
                    key={code}
                    accessibilityRole="button"
                    accessibilityState={{ selected: filter === code }}
                    onPress={() => setFilter(code)}
                    style={[styles.chip, filter === code ? styles.chipOn : null]}
                  >
                    <MediumText fontSize={13} color={filter === code ? colors.black : colors.white}>
                      {code === 'all' ? t('words.bank.all') : LANGUAGE_NAMES[code]}
                    </MediumText>
                  </Pressable>
                ))}
              </View>
              <Button
                title={t('words.bank.reviewDue', { count: due })}
                compact
                disabled={shown.length === 0}
                icon={<Layers size={16} color={colors.black} />}
                onPress={() => router.push({ pathname: '/games/builder/cards', params: filter === 'all' ? {} : { language: filter } })}
              />
            </View>
          }
          renderItem={({ item: { item, entry } }) => (
            <View style={styles.row}>
              <ListenButton item={item} size={40} onError={() => toast.show(t('words.audioFailed'), 'error')} />
              <View style={styles.flex}>
                <BoldText fontSize={16}>{item.text}</BoldText>
                <RegularText fontSize={13} color={colors.gray} numberOfLines={2}>
                  {t(item.meaningKey)} · {LANGUAGE_NAMES[item.language]}
                </RegularText>
              </View>
              <View style={styles.boxes} accessibilityLabel={t('words.bank.strength', { level: entry.box + 1, total: BOX_DAYS.length })}>
                {BOX_DAYS.map((_, box) => (
                  <View key={box} style={[styles.box, box <= entry.box ? styles.boxOn : null]} />
                ))}
              </View>
            </View>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  list: { gap: 8, paddingBottom: 32 },
  header: { gap: 12, paddingBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: 34, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: gameColors.panel, borderWidth: 1, borderColor: gameColors.panelEdge },
  chipOn: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  boxes: { flexDirection: 'row', gap: 3 },
  box: { width: 6, height: 16, borderRadius: 2, backgroundColor: '#FFFFFF22' },
  boxOn: { backgroundColor: gameColors.green },
});

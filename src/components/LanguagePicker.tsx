import { Check, Globe, Languages, MapPin, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, BoldText, EmptyState, IconButton, MediumText, RegularText, SearchField } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchLanguages } from '@/store/slices/preferencesSlice';
import { colors, radius } from '@/theme';

/** The filters, in the order they scroll: global first, then Nigeria and its neighbours, then the rest of Africa. */
const REGIONS: { key: string; flag?: string }[] = [
  { key: 'GLOBAL' },
  { key: 'NG', flag: '\u{1F1F3}\u{1F1EC}' },
  { key: 'GH', flag: '\u{1F1EC}\u{1F1ED}' },
  { key: 'ZA', flag: '\u{1F1FF}\u{1F1E6}' },
  { key: 'CM', flag: '\u{1F1E8}\u{1F1F2}' },
  { key: 'BJ', flag: '\u{1F1E7}\u{1F1EF}' },
  { key: 'NE', flag: '\u{1F1F3}\u{1F1EA}' },
  { key: 'KE', flag: '\u{1F1F0}\u{1F1EA}' },
  { key: 'ET', flag: '\u{1F1EA}\u{1F1F9}' },
  { key: 'CD', flag: '\u{1F1E8}\u{1F1E9}' },
  { key: 'SN', flag: '\u{1F1F8}\u{1F1F3}' },
  { key: 'UG', flag: '\u{1F1FA}\u{1F1EC}' },
  { key: 'TZ', flag: '\u{1F1F9}\u{1F1FF}' },
  { key: 'WA' },
  { key: 'SAF' },
  { key: 'NAF' },
  { key: 'AF' },
];

interface LanguagePickerProps {
  selected: string | null;
  /** Code currently being saved; shows a spinner on that row. */
  saving?: string | null;
  onChoose: (code: string) => void;
}

/** Searchable list of every language the server can translate into. */
export function LanguagePicker({ selected, saving = null, onChoose }: LanguagePickerProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const languages = useAppSelector((state) => state.preferences.languages);
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<string | null>(null);
  // Tapping a language only marks it; Save applies it. Null means nothing new is marked.
  const [marked, setMarked] = useState<string | null>(null);
  const active = marked ?? selected;
  const changed = marked !== null && marked !== selected;

  useEffect(() => {
    if (languages.length === 0) void dispatch(fetchLanguages());
  }, [dispatch, languages.length]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const inRegion = region ? languages.filter((language) => (language.regions ?? ['GLOBAL']).includes(region)) : languages;
    if (!needle) return inRegion;
    return inRegion.filter(
      (language) =>
        language.name.toLowerCase().includes(needle) ||
        language.nativeName.toLowerCase().includes(needle) ||
        language.code.toLowerCase() === needle,
    );
  }, [languages, query, region]);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder={t('settings.searchLanguage')}
        clearLabel={t('common.close')}
      />
      {/* Scroll through countries to narrow the list; tap again to show every language. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.regionsBar} contentContainerStyle={styles.regions} keyboardShouldPersistTaps="handled">
        {[null, ...REGIONS.map((entry) => entry.key)].map((key) => {
          const entry = REGIONS.find((item) => item.key === key);
          const active = region === key;
          return (
            <Pressable
              key={key ?? 'all'}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setRegion(active && key !== null ? null : key)}
              style={[styles.region, active ? styles.regionOn : null]}
            >
              {entry?.flag ? (
                <Text style={styles.flag} allowFontScaling={false}>
                  {entry.flag}
                </Text>
              ) : key === 'GLOBAL' ? (
                <Globe size={15} color={active ? colors.black : colors.white} />
              ) : key ? (
                <MapPin size={15} color={active ? colors.black : colors.white} />
              ) : null}
              <MediumText fontSize={13} color={active ? colors.black : colors.white}>
                {t(key ? `regions.${key}` : 'regions.all')}
              </MediumText>
            </Pressable>
          );
        })}
      </ScrollView>
      {languages.length === 0 ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.white} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.code}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState icon={<Languages size={30} color={colors.white} />} title={t('settings.noLanguage')} />
          }
          renderItem={({ item }) => {
            const isSelected = item.code === active;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={item.name}
                accessibilityState={{ selected: isSelected }}
                onPress={() => setMarked(item.code)}
                style={[styles.row, isSelected ? styles.rowSelected : null]}
              >
                <View style={styles.text}>
                  <MediumText fontSize={16} color={isSelected ? colors.black : undefined}>
                    {item.nativeName}
                  </MediumText>
                  <RegularText fontSize={13} color={isSelected ? colors.ink : colors.gray}>
                    {item.name}
                  </RegularText>
                </View>
                {saving === item.code ? (
                  <ActivityIndicator color={isSelected ? colors.black : colors.white} />
                ) : isSelected ? (
                  <View style={styles.tick}>
                    <Check size={16} color={colors.pureWhite} strokeWidth={3} />
                  </View>
                ) : null}
              </Pressable>
            );
          }}
        />
      )}
      {changed || saving ? (
        <Button
          title={t('common.save')}
          loading={Boolean(saving)}
          onPress={() => {
            if (marked) onChoose(marked);
            setMarked(null);
          }}
          style={styles.save}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

interface LanguageSheetProps extends LanguagePickerProps {
  visible: boolean;
  title: string;
  onClose: () => void;
}

/** Full-screen language list, used to translate a single message into another language. */
export function LanguageSheet({ visible, title, onClose, ...picker }: LanguageSheetProps) {
  const { t } = useTranslation();
  // A modal is its own native window, so the insets are taken from the app's root provider.
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.sheet, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <BoldText fontSize={22} numberOfLines={1} style={styles.flex}>
            {title}
          </BoldText>
          <IconButton label={t('common.close')} onPress={onClose}>
            <X size={20} color={colors.white} />
          </IconButton>
        </View>
        <LanguagePicker {...picker} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  regionsBar: { flexGrow: 0, marginTop: 10 },
  regions: { gap: 8, paddingRight: 8 },
  region: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.card },
  regionOn: { backgroundColor: colors.pureWhite },
  flag: { fontSize: 17, lineHeight: 21 },
  flex: { flex: 1 },
  sheet: { flex: 1, backgroundColor: colors.black, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 60 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 8, paddingVertical: 14, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  /** The chosen language: a solid white row, not an outline. */
  rowSelected: { backgroundColor: colors.pureWhite },
  tick: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  save: { marginTop: 8, marginBottom: 8 },
});

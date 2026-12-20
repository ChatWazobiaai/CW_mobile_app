import { Globe, Languages, MapPin, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LanguageDetailsSheet } from '@/components/language/LanguageDetailsSheet';
import { SwipeLanguageRow } from '@/components/language/SwipeLanguageRow';
import { Button, BoldText, EmptyState, IconButton, MediumText, RegularText, SearchField } from '@/components/ui';
import { markLanguageSwiped, recordLanguageUse, toggleFavouriteLanguage, useLanguageChoices } from '@/hooks/useLanguageChoices';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchLanguages } from '@/store/slices/preferencesSlice';
import { colors, radius } from '@/theme';
import type { LanguageOption } from '@/types/shared';
import { arrangeLanguages, type LanguageRow } from '@/utils/languageOrder';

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
  const choices = useLanguageChoices();
  // The row whose swipe actions are showing, and the language whose details sheet is open.
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [details, setDetails] = useState<LanguageOption | null>(null);
  const changed = marked !== null && marked !== selected;

  // Fetched each time the list opens, so changes on the server (such as which languages are
  // Nigerian) show at once instead of after the app restarts. The last list shows meanwhile.
  useEffect(() => {
    void dispatch(fetchLanguages());
  }, [dispatch]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const inRegion = region ? languages.filter((language) => (language.regions ?? ['GLOBAL']).includes(region)) : languages;
    const matching = needle
      ? inRegion.filter(
          (language) =>
            language.name.toLowerCase().includes(needle) ||
            language.nativeName.toLowerCase().includes(needle) ||
            language.code.toLowerCase() === needle,
        )
      : inRegion;
    return arrangeLanguages(matching, region, choices);
  }, [choices, languages, query, region]);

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
              hitSlop={{ top: 6, bottom: 6 }}
              style={({ pressed }) => [styles.region, active ? styles.regionOn : null, pressed ? styles.regionPressed : null]}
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
      {!choices.swiped ? (
        <RegularText fontSize={12} color={colors.gray} style={styles.hint}>
          {t('settings.languageSwipeHint')}
        </RegularText>
      ) : null}
      {languages.length === 0 ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.white} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(row: LanguageRow) => (row.kind === 'header' ? `#${row.section}` : row.language.code)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          onScrollBeginDrag={() => setOpenRow(null)}
          ListEmptyComponent={
            <EmptyState icon={<Languages size={30} color={colors.white} />} title={t('settings.noLanguage')} />
          }
          renderItem={({ item: row }) => {
            if (row.kind === 'header') {
              return (
                <MediumText fontSize={13} color={colors.gray} style={styles.sectionTitle}>
                  {t(`settings.languageSection_${row.section}`)}
                </MediumText>
              );
            }
            const item = row.language;
            const firstLanguage = filtered.find((entry) => entry.kind === 'language');
            return (
              <SwipeLanguageRow
                language={item}
                selected={item.code === active}
                saving={saving === item.code}
                favourite={choices.favourites.includes(item.code)}
                open={openRow === item.code}
                hint={!choices.swiped && firstLanguage?.kind === 'language' && firstLanguage.language.code === item.code}
                onOpenChange={(open) => {
                  if (open) markLanguageSwiped();
                  setOpenRow(open ? item.code : null);
                }}
                onPress={() => {
                  setOpenRow(null);
                  setMarked(item.code);
                }}
                onToggleFavourite={() => toggleFavouriteLanguage(item.code)}
                onDetails={() => setDetails(item)}
              />
            );
          }}
        />
      )}
      {changed || saving ? (
        <Button
          title={t('common.save')}
          loading={Boolean(saving)}
          onPress={() => {
            if (marked) {
              recordLanguageUse(marked);
              onChoose(marked);
            }
            setMarked(null);
          }}
          style={styles.save}
        />
      ) : null}
      <LanguageDetailsSheet
        language={details}
        favourite={details ? choices.favourites.includes(details.code) : false}
        onToggleFavourite={() => details && toggleFavouriteLanguage(details.code)}
        onClose={() => setDetails(null)}
      />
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
  regionsBar: { flexGrow: 0, flexShrink: 0, marginTop: 12, marginBottom: 4 },
  regions: { gap: 8, paddingRight: 16, alignItems: 'center' },
  region: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 7,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassEdge,
  },
  regionOn: { backgroundColor: colors.pureWhite, borderColor: colors.pureWhite },
  regionPressed: { opacity: 0.6 },
  flag: { fontSize: 18, lineHeight: 22 },
  flex: { flex: 1 },
  sheet: { flex: 1, backgroundColor: colors.black, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 60 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 8, paddingVertical: 14, flexGrow: 1 },
  hint: { marginTop: 8, marginLeft: 4 },
  sectionTitle: { marginTop: 6, marginLeft: 4 },
  save: { marginTop: 8, marginBottom: 8 },
});

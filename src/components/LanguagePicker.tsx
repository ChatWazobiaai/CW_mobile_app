import { Check, Languages, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BoldText, EmptyState, IconButton, MediumText, RegularText, SearchField } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchLanguages } from '@/store/slices/preferencesSlice';
import { colors, radius } from '@/theme';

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

  useEffect(() => {
    if (languages.length === 0) void dispatch(fetchLanguages());
  }, [dispatch, languages.length]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return languages;
    return languages.filter(
      (language) =>
        language.name.toLowerCase().includes(needle) ||
        language.nativeName.toLowerCase().includes(needle) ||
        language.code.toLowerCase() === needle,
    );
  }, [languages, query]);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder={t('settings.searchLanguage')}
        clearLabel={t('common.close')}
      />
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
            const isSelected = item.code === selected;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={item.name}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onChoose(item.code)}
                style={[styles.row, isSelected ? styles.rowSelected : null]}
              >
                <View style={styles.text}>
                  <MediumText fontSize={16}>{item.nativeName}</MediumText>
                  <RegularText fontSize={13} color={colors.gray}>
                    {item.name}
                  </RegularText>
                </View>
                {saving === item.code ? (
                  <ActivityIndicator color={colors.white} />
                ) : isSelected ? (
                  <Check size={20} color={colors.white} />
                ) : null}
              </Pressable>
            );
          }}
        />
      )}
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
    borderWidth: 1.5,
    borderColor: colors.transparent,
  },
  rowSelected: { borderColor: colors.white },
  text: { flex: 1, gap: 2 },
});

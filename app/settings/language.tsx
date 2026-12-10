import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { APP_LANGUAGES, NATIVE_LANGUAGE_NAMES, currentLanguage, setAppLanguage } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch } from '@/store/hooks';
import { updateProfile } from '@/store/slices/userSlice';
import { colors, radius } from '@/theme';
import type { AppLanguage } from '@/types/shared';

export default function AppLanguageScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const active = currentLanguage();

  const choose = async (language: AppLanguage) => {
    if (language === active) return;
    // Switch the interface at once, then store the choice on the account.
    await setAppLanguage(language);
    const result = await dispatch(updateProfile({ language }));
    if (updateProfile.rejected.match(result)) toast.showError(result.payload);
  };

  return (
    <Screen>
      <ScreenHeader title={t('settings.appLanguage')} />
      <View style={styles.list}>
        {APP_LANGUAGES.map((language) => {
          const selected = language === active;
          return (
            <Pressable
              key={language}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => void choose(language)}
              style={[styles.row, selected ? styles.rowSelected : null]}
            >
              <View style={styles.text}>
                <MediumText fontSize={17}>{NATIVE_LANGUAGE_NAMES[language]}</MediumText>
                <RegularText fontSize={13} color={colors.gray}>
                  {t(`languages.${language}`)}
                </RegularText>
              </View>
              {selected ? <Check size={20} color={colors.primary} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10, marginTop: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.transparent,
  },
  rowSelected: { borderColor: colors.primary },
  text: { flex: 1, gap: 2 },
});

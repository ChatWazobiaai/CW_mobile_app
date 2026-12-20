import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { LanguagePicker } from '@/components/LanguagePicker';
import { RegularText, Screen, ScreenHeader } from '@/components/ui';
import { currentLanguage, isAppLanguage, loadExtraLanguage, setAppLanguage } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { useAppDispatch } from '@/store/hooks';
import { updateProfile } from '@/store/slices/userSlice';
import { colors } from '@/theme';

/**
 * The app's own language: any language it can translate into. Eight are built in; the others are
 * translated by AI on the server the first time anyone picks them, then kept on the phone.
 */
export default function AppLanguageScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const [current, setCurrent] = useState(currentLanguage);
  const [saving, setSaving] = useState<string | null>(null);

  const choose = async (code: string) => {
    if (code === current || saving) return;
    setSaving(code);
    if (isAppLanguage(code)) {
      // Switch the interface at once, then store the choice on the account.
      await setAppLanguage(code);
      const result = await dispatch(updateProfile({ language: code }));
      if (updateProfile.rejected.match(result)) toast.showError(result.payload);
    } else {
      let told = false;
      const ready = await loadExtraLanguage(code, (language) => api.appLanguage(language), () => {
        if (told) return;
        told = true;
        toast.show(t('settings.preparingLanguage'));
      });
      if (!ready) {
        setSaving(null);
        toast.show(t('settings.languageNotReady'), 'error');
        return;
      }
      await setAppLanguage(code);
    }
    setSaving(null);
    setCurrent(code);
    toast.show(t('settings.saved'), 'success');
  };

  return (
    <Screen>
      <ScreenHeader title={t('settings.appLanguage')} />
      <RegularText fontSize={14} color={colors.gray} style={styles.hint}>
        {t('settings.appLanguageHint')}
      </RegularText>
      <LanguagePicker selected={current} saving={saving} onChoose={(code) => void choose(code)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { marginBottom: 12 },
});

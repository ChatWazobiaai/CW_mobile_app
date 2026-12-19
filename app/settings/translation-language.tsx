import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { LanguagePicker } from '@/components/LanguagePicker';
import { RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { updateProfile } from '@/store/slices/userSlice';
import { colors } from '@/theme';

/** "Default Translate To": the language every incoming message is translated into. */
export default function TranslationLanguageScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const selected = useAppSelector((state) => state.user.user?.translationLanguage ?? 'pcm');
  const [saving, setSaving] = useState<string | null>(null);

  const choose = async (code: string) => {
    if (code === selected || saving) return;
    setSaving(code);
    const result = await dispatch(updateProfile({ translationLanguage: code }));
    setSaving(null);
    if (updateProfile.rejected.match(result)) toast.showError(result.payload);
    else toast.show(t('settings.saved'), 'success');
  };

  return (
    <Screen>
      <ScreenHeader title={t('settings.translationLanguage')} />
      <RegularText fontSize={14} color={colors.gray} style={styles.hint}>
        {t('settings.translationLanguageHint')}
      </RegularText>
      <LanguagePicker selected={selected} saving={saving} onChoose={(code) => void choose(code)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { marginBottom: 12 },
});

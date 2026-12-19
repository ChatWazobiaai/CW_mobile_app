import { useRouter } from '@/hooks/useRouter';
import { AtSign, Check, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, KeyboardScreen, RegularText, Screen, ScreenHeader, TextField } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { updateProfile } from '@/store/slices/userSlice';
import { colors } from '@/theme';

const PATTERN = /^[a-z0-9_]{3,20}$/;
type Check = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

/** Choose or change your unique @username. */
export default function UsernameScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const current = useAppSelector((state) => state.user.user?.handle ?? null);
  const [value, setValue] = useState(current ?? '');
  const [check, setCheck] = useState<Check>('idle');
  const [saving, setSaving] = useState(false);

  const handle = value.trim().replace(/^@/, '').toLowerCase();
  const unchanged = handle === current;

  useEffect(() => {
    if (!handle || unchanged) {
      setCheck('idle');
      return undefined;
    }
    if (!PATTERN.test(handle) || /^_|_$/.test(handle)) {
      setCheck('invalid');
      return undefined;
    }
    setCheck('checking');
    let alive = true;
    // Wait for a pause in typing before asking the server.
    const timer = setTimeout(() => {
      api
        .checkHandle(handle)
        .then((result) => {
          if (alive) setCheck(!result.valid ? 'invalid' : result.available ? 'available' : 'taken');
        })
        .catch(() => alive && setCheck('idle'));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [handle, unchanged]);

  const save = async () => {
    setSaving(true);
    const result = await dispatch(updateProfile({ handle }));
    setSaving(false);
    if (updateProfile.fulfilled.match(result)) {
      toast.show(t('username.saved', { handle }), 'success');
      router.back();
    } else {
      toast.showError(result.payload);
      if (result.payload === 'HANDLE_TAKEN') setCheck('taken');
    }
  };

  const hint =
    check === 'invalid'
      ? t('username.rules')
      : check === 'taken'
        ? t('username.taken')
        : check === 'available'
          ? t('username.available')
          : check === 'checking'
            ? t('username.checking')
            : t('username.hint');

  return (
    <Screen>
      <ScreenHeader title={t('username.title')} />
      <KeyboardScreen>
        <View style={styles.body}>
          <TextField
            label={t('username.label')}
            value={value}
            onChangeText={(text) => setValue(text.replace(/\s/g, ''))}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            maxLength={21}
            left={<AtSign size={18} color={colors.gray} />}
            error={check === 'invalid' || check === 'taken' ? hint : null}
            accessibilityHint={t('username.rules')}
          />
          {check !== 'invalid' && check !== 'taken' ? (
            <View style={styles.status} accessibilityLiveRegion="polite">
              {check === 'available' ? <Check size={16} color={colors.switchOn} /> : null}
              <RegularText fontSize={13} color={check === 'available' ? colors.switchOn : colors.gray}>
                {hint}
              </RegularText>
            </View>
          ) : (
            <View style={styles.status}>
              <X size={16} color={colors.gray} />
              <RegularText fontSize={13} color={colors.gray}>
                {t('username.rules')}
              </RegularText>
            </View>
          )}
          <Button title={t('common.save')} onPress={save} loading={saving} disabled={check !== 'available'} />
        </View>
      </KeyboardScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingTop: 24 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});

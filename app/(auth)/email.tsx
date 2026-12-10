import { Mail } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthScaffold } from '@/components/AuthScaffold';
import { Button, MediumText, RegularText, TextField } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { useAppDispatch } from '@/store/hooks';
import { logoutUser, setUser } from '@/store/slices/userSlice';
import { colors } from '@/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESEND_SECONDS = 30;

/**
 * Last sign-up step: a verified email. One email per account keeps out throwaway accounts, and
 * it is where account emails go. The root layout moves on once the email is confirmed.
 */
export default function EmailScreen() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const send = async () => {
    setBusy(true);
    try {
      const result = await api.startContactChange('email', email.trim());
      setSentTo(result.to.new);
      setSeconds(RESEND_SECONDS);
      // Development servers return the code so it can be tested without an inbox.
      if (result.devCodes) setCode(result.devCodes.new);
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      dispatch(setUser(await api.confirmContactChange({ newCode: code.trim() })));
      toast.show(t('signupEmail.verified'), 'success');
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setBusy(false);
    }
  };

  const footer = sentTo ? (
    <Button title={t('signupEmail.verify')} onPress={() => void confirm()} disabled={code.trim().length !== 6} loading={busy} />
  ) : (
    <Button title={t('signupEmail.sendCode')} onPress={() => void send()} disabled={!EMAIL.test(email.trim())} loading={busy} />
  );

  return (
    <AuthScaffold step={4} title={t('signupEmail.title')} subtitle={sentTo ? t('signupEmail.sentTo', { email: sentTo }) : t('signupEmail.subtitle')} canGoBack={false} footer={footer}>
      {sentTo ? (
        <View style={styles.stack}>
          <TextField
            label={t('signupEmail.code')}
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            autoFocus
          />
          <RegularText fontSize={13} color={colors.gray}>
            {t('signupEmail.checkSpam')}
          </RegularText>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" hitSlop={10} disabled={seconds > 0 || busy} onPress={() => void send()}>
              <MediumText fontSize={14} color={seconds > 0 ? colors.gray : colors.white}>
                {seconds > 0 ? t('auth.resendIn', { seconds }) : t('auth.resend')}
              </MediumText>
            </Pressable>
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => { setSentTo(null); setCode(''); }}>
              <MediumText fontSize={14} color={colors.white}>
                {t('signupEmail.changeEmail')}
              </MediumText>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.stack}>
          <TextField
            label={t('signupEmail.email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            autoFocus
            left={<Mail size={18} color={colors.gray} />}
          />
          <RegularText fontSize={13} color={colors.gray}>
            {t('signupEmail.why')}
          </RegularText>
        </View>
      )}
      <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void dispatch(logoutUser())} style={styles.switch}>
        <MediumText fontSize={14} color={colors.gray}>
          {t('auth.useAnotherNumber')}
        </MediumText>
      </Pressable>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  switch: { alignSelf: 'center', marginTop: 8 },
});

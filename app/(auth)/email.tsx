import { useRouter } from '@/hooks/useRouter';
import { Mail } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthScaffold } from '@/components/AuthScaffold';
import { Button, MediumText, RegularText, TextField } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { useAppDispatch } from '@/store/hooks';
import { logoutUser } from '@/store/slices/userSlice';
import { colors } from '@/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Last sign-up step: the email to verify. One email per account keeps out throwaway accounts,
 * and it is where account emails go. Once the code is sent, the code page opens.
 */
export default function EmailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);

  // A second tap before the first answer would ask for a second code.
  const inFlight = useRef(false);
  const send = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const value = email.trim();
    setSending(true);
    try {
      const result = await api.startContactChange('email', value);
      // Development servers return the code so it can be tested without an inbox.
      router.push({ pathname: '/email-code', params: { email: value, to: result.to.new, ...(result.devCodes ? { dev: result.devCodes.new } : {}) } });
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  return (
    <AuthScaffold
      step={4}
      title={t('signupEmail.title')}
      subtitle={t('signupEmail.subtitle')}
      canGoBack={false}
      footer={<Button title={t('signupEmail.sendCode')} onPress={() => void send()} disabled={!EMAIL.test(email.trim())} loading={sending} />}
    >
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
          returnKeyType="send"
          onSubmitEditing={() => EMAIL.test(email.trim()) && void send()}
          left={<Mail size={18} color={colors.gray} />}
        />
        <RegularText fontSize={13} color={colors.gray}>
          {t('signupEmail.why')}
        </RegularText>
      </View>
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
  switch: { alignSelf: 'center', marginTop: 8 },
});

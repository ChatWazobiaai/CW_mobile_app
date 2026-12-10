import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AuthScaffold } from '@/components/AuthScaffold';
import { BoldText, Button, MediumText, RegularText } from '@/components/ui';
import { errorMessage } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { useAppDispatch } from '@/store/hooks';
import { setUser } from '@/store/slices/userSlice';
import { colors, radius } from '@/theme';
import type { LocalErrorCode } from '@/i18n';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

/** Enter the code emailed in the sign-up email step. The root layout moves on once it is verified. */
export default function EmailCodeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ email?: string; to?: string; dev?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';
  const [sentTo, setSentTo] = useState(typeof params.to === 'string' ? params.to : email);
  const [devCode, setDevCode] = useState(typeof params.dev === 'string' ? params.dev : '');
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<LocalErrorCode | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // Opened without an email (for example after a reload): go back to typing it.
  useEffect(() => {
    if (!email) router.replace('/email');
  }, [email, router]);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const verify = async (value: string) => {
    if (value.length !== CODE_LENGTH || verifying) return;
    setVerifying(true);
    try {
      dispatch(setUser(await api.confirmContactChange({ newCode: value })));
      toast.show(t('signupEmail.verified'), 'success');
    } catch (caught) {
      setError(codeOf(caught));
    } finally {
      setVerifying(false);
    }
  };

  const onChange = (value: string) => {
    const next = value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(next);
    setError(null);
    if (next.length === CODE_LENGTH) void verify(next);
  };

  const resend = async () => {
    if (!email || seconds > 0 || sending) return;
    setSending(true);
    try {
      const result = await api.startContactChange('email', email);
      setSentTo(result.to.new);
      setDevCode(result.devCodes?.new ?? '');
      setCode('');
      setError(null);
      setSeconds(RESEND_SECONDS);
      toast.show(t('auth.codeResent'), 'success');
      input.current?.focus();
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthScaffold
      step={4}
      title={t('signupEmail.codeTitle')}
      subtitle={t('signupEmail.sentTo', { email: sentTo })}
      footer={<Button title={t('signupEmail.verify')} onPress={() => void verify(code)} loading={verifying} disabled={code.length !== CODE_LENGTH} />}
    >
      <View style={styles.body}>
        <Pressable accessibilityLabel={t('signupEmail.code')} onPress={() => input.current?.focus()} style={styles.boxes}>
          {Array.from({ length: CODE_LENGTH }, (_, index) => {
            const active = index === Math.min(code.length, CODE_LENGTH - 1);
            return (
              <View key={index} style={[styles.box, active || error ? styles.boxActive : null]}>
                <BoldText fontSize={24}>{code[index] ?? ''}</BoldText>
              </View>
            );
          })}
        </Pressable>
        <TextInput
          ref={input}
          value={code}
          onChangeText={onChange}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={CODE_LENGTH}
          autoFocus
          caretHidden
          style={styles.hidden}
        />

        {error ? <RegularText fontSize={14}>{errorMessage(error)}</RegularText> : null}
        {devCode ? (
          <View style={styles.dev}>
            <MediumText fontSize={14}>{t('auth.devCode', { code: devCode })}</MediumText>
          </View>
        ) : null}
        <RegularText fontSize={13} color={colors.gray}>
          {t('signupEmail.checkSpam')}
        </RegularText>

        <View style={styles.row}>
          <Pressable accessibilityRole="button" disabled={seconds > 0 || sending} onPress={() => void resend()} hitSlop={10}>
            <MediumText fontSize={15} color={seconds > 0 ? colors.gray : colors.white}>
              {seconds > 0 ? t('auth.resendIn', { seconds }) : t('auth.resend')}
            </MediumText>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={10}>
            <MediumText fontSize={15} color={colors.white}>
              {t('signupEmail.changeEmail')}
            </MediumText>
          </Pressable>
        </View>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16 },
  boxes: { flexDirection: 'row', gap: 8 },
  box: {
    flex: 1,
    height: 64,
    borderWidth: 1.7,
    borderColor: colors.gray65,
    borderRadius: radius.lg,
    backgroundColor: colors.inputFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: { borderColor: colors.white },
  hidden: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  dev: { alignSelf: 'flex-start', backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});

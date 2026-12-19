import { useRouter } from '@/hooks/useRouter';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AuthScaffold } from '@/components/AuthScaffold';
import { BoldText, Button, MediumText, RegularText } from '@/components/ui';
import { errorMessage } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearOtpError, resendOtp, verifyOtp } from '@/store/slices/otpSlice';
import { colors, radius } from '@/theme';

const CODE_LENGTH = 6;

export default function OtpScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { phoneNumber, resendInSeconds, devOtp, sending, verifying, error } = useAppSelector((state) => state.otp);
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(resendInSeconds);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // Without a number there is nothing to verify (for example after a reload): start over.
  useEffect(() => {
    if (!phoneNumber) router.replace('/phone');
  }, [phoneNumber, router]);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const verify = (value: string) => {
    if (!phoneNumber || value.length !== CODE_LENGTH || verifying) return;
    // On success the root layout routes onward as soon as the session exists.
    void dispatch(verifyOtp({ phoneNumber, otp: value }));
  };

  const onChange = (value: string) => {
    const next = value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(next);
    if (error) dispatch(clearOtpError());
    if (next.length === CODE_LENGTH) verify(next);
  };

  const resend = async () => {
    if (!phoneNumber || seconds > 0 || sending) return;
    const result = await dispatch(resendOtp(phoneNumber));
    if (resendOtp.fulfilled.match(result)) {
      setCode('');
      setSeconds(result.payload.resendInSeconds);
      toast.show(t('auth.codeResent'), 'success');
      input.current?.focus();
    }
  };

  return (
    <AuthScaffold
      step={2}
      title={t('auth.otpTitle')}
      subtitle={t('auth.otpSubtitle', { phone: phoneNumber ?? '' })}
      footer={
        <Button
          title={t('auth.verify')}
          onPress={() => verify(code)}
          loading={verifying}
          disabled={code.length !== CODE_LENGTH}
        />
      }
    >
      <View style={styles.body}>
        <Pressable accessibilityLabel={t('auth.otpLabel')} onPress={() => input.current?.focus()} style={styles.boxes}>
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
          autoComplete="sms-otp"
          maxLength={CODE_LENGTH}
          autoFocus
          caretHidden
          style={styles.hidden}
        />

        {error ? <RegularText fontSize={14}>{errorMessage(error)}</RegularText> : null}
        {devOtp ? (
          <View style={styles.dev}>
            <MediumText fontSize={14}>{t('auth.devCode', { code: devOtp })}</MediumText>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          disabled={seconds > 0 || sending}
          onPress={() => void resend()}
          hitSlop={10}
          style={styles.resend}
        >
          <MediumText fontSize={15} color={seconds > 0 ? colors.gray : colors.white}>
            {seconds > 0 ? t('auth.resendIn', { seconds }) : t('auth.resend')}
          </MediumText>
        </Pressable>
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
  dev: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  resend: { alignSelf: 'flex-start' },
});

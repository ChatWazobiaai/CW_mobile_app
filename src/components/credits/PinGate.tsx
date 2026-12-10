import { Lock } from 'lucide-react-native';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import { BoldText, Button, RegularText, Sheet } from '@/components/ui';
import { codeOf } from '@/store/helpers';
import { useAppSelector } from '@/store/hooks';
import { disableBiometrics, unlockWithBiometrics } from '@/services/transferPin';
import { colors, radius } from '@/theme';
import { fontFamily } from '@/theme/typography';

type Resolve = (pin: string | null) => void;

/**
 * Guards coin transfers with the transfer PIN: Face ID / fingerprint when turned on, otherwise
 * (or when that fails) the PIN typed in a sheet. Render `element` once in the screen.
 */
export function usePinGate(): {
  element: ReactNode;
  /** Runs `action` with the PIN when one is set. Returns null when the person cancels. */
  run: <T>(action: (pin: string | undefined) => Promise<T>) => Promise<T | null>;
} {
  const { t } = useTranslation();
  const pinSet = useAppSelector((state) => state.user.user?.transferPinSet ?? false);
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const resolver = useRef<Resolve | null>(null);

  const ask = useCallback((message: string | null = null) => {
    setValue('');
    setError(message);
    setVisible(true);
    return new Promise<string | null>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = (pin: string | null) => {
    setVisible(false);
    resolver.current?.(pin);
    resolver.current = null;
  };

  const run = useCallback(
    async <T,>(action: (pin: string | undefined) => Promise<T>): Promise<T | null> => {
      if (!pinSet) return action(undefined);
      const fromBiometrics = await unlockWithBiometrics(t('pin.biometricPrompt'));
      let pin = fromBiometrics ?? (await ask());
      // Keep asking while the typed PIN is wrong; stop on cancel or any other error.
      for (;;) {
        if (pin === null) return null;
        try {
          return await action(pin);
        } catch (failure) {
          const code = codeOf(failure);
          if (code !== 'PIN_INCORRECT') throw failure;
          // A PIN unlocked by Face ID is out of date (changed on another phone): forget it.
          if (pin === fromBiometrics) await disableBiometrics();
          pin = await ask(t('errors.PIN_INCORRECT'));
        }
      }
    },
    [ask, pinSet, t],
  );

  const element = (
    <Sheet visible={visible} onClose={() => finish(null)} closeLabel={t('common.close')}>
      <View style={styles.body}>
        <View style={styles.icon}>
          <Lock size={22} color={colors.white} />
        </View>
        <BoldText fontSize={18} center>
          {t('pin.enterTitle')}
        </BoldText>
        <TextInput
          value={value}
          onChangeText={(text) => setValue(text.replace(/[^0-9]/g, '').slice(0, 6))}
          keyboardType="number-pad"
          secureTextEntry
          autoFocus
          maxLength={6}
          textContentType="oneTimeCode"
          style={styles.input}
          accessibilityLabel={t('pin.enterTitle')}
          onSubmitEditing={() => value.length >= 4 && finish(value)}
        />
        {error ? (
          <RegularText fontSize={13} center color={colors.white} accessibilityLiveRegion="polite">
            {error}
          </RegularText>
        ) : null}
        <Button title={t('pin.confirm')} disabled={value.length < 4} onPress={() => finish(value)} />
      </View>
    </Sheet>
  );

  return { element, run };
}

const styles = StyleSheet.create({
  body: { gap: 14, alignItems: 'stretch' },
  icon: { alignSelf: 'center', width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  input: {
    alignSelf: 'center',
    minWidth: 180,
    textAlign: 'center',
    letterSpacing: 12,
    fontSize: 30,
    color: colors.white,
    fontFamily: fontFamily.bold,
    borderBottomWidth: 2,
    borderBottomColor: colors.gray65,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
});

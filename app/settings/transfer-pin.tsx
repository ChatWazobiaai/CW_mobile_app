import { Fingerprint, KeyRound, ShieldCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { BoldText, Button, KeyboardScreen, MediumText, RegularText, Screen, ScreenHeader, TextField } from '@/components/ui';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { biometricsAvailable, biometricsOn, disableBiometrics, enableBiometrics } from '@/services/transferPin';
import { useAppSelector } from '@/store/hooks';
import { codeOf } from '@/store/helpers';
import { colors, radius } from '@/theme';

const PIN = /^\d{4,6}$/;
type Mode = 'view' | 'set' | 'change' | 'remove' | 'biometrics';

/** PIN field: digits only, hidden. */
function PinField({ label, value, onChange, error }: { label: string; value: string; onChange: (value: string) => void; error?: string | null }) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={(text) => onChange(text.replace(/[^0-9]/g, '').slice(0, 6))}
      keyboardType="number-pad"
      secureTextEntry
      maxLength={6}
      textContentType="oneTimeCode"
      error={error ?? null}
    />
  );
}

/** An optional PIN before sending coins, unlocked by Face ID or fingerprint if wanted. */
export default function TransferPinScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const dialog = useDialog();
  const pinSet = useAppSelector((state) => state.user.user?.transferPinSet ?? false);
  const [mode, setMode] = useState<Mode>('view');
  const [current, setCurrent] = useState('');
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [bioOn, setBioOn] = useState(false);
  const bioAvailable = biometricsAvailable();
  const bioName = Platform.OS === 'ios' ? t('pin.faceId') : t('pin.fingerprint');

  useEffect(() => {
    void biometricsOn().then(setBioOn);
  }, [pinSet]);

  const reset = (next: Mode) => {
    setCurrent('');
    setPin('');
    setAgain('');
    setMode(next);
  };

  const mismatch = again.length > 0 && pin !== again;
  const newReady = PIN.test(pin) && pin === again;

  const save = async () => {
    setBusy(true);
    try {
      await api.setTransferPin(pin, mode === 'change' ? current : undefined);
      // A changed PIN replaces the copy Face ID unlocks.
      if (bioOn) await enableBiometrics(pin, t('pin.biometricPrompt')).catch(() => disableBiometrics());
      toast.show(mode === 'change' ? t('pin.changed') : t('pin.set'), 'success');
      reset('view');
    } catch (error) {
      toast.showError(codeOf(error));
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    dialog.confirm({
      title: t('pin.removeTitle'),
      message: t('pin.removeMessage'),
      confirmLabel: t('pin.remove'),
      onConfirm: () => {
        void (async () => {
          setBusy(true);
          try {
            await api.removeTransferPin(current);
            await disableBiometrics();
            setBioOn(false);
            toast.show(t('pin.removed'), 'success');
            reset('view');
          } catch (error) {
            toast.showError(codeOf(error));
          } finally {
            setBusy(false);
          }
        })();
      },
    });

  // Turning Face ID on: check the PIN with the server first, then keep it behind Face ID.
  const turnOnBiometrics = async () => {
    setBusy(true);
    try {
      await api.setTransferPin(current, current);
      await enableBiometrics(current, t('pin.biometricPrompt'));
      setBioOn(true);
      toast.show(t('pin.biometricsOn', { method: bioName }), 'success');
      reset('view');
    } catch (error) {
      toast.showError(codeOf(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('pin.title')} />
      <KeyboardScreen>
        <View style={styles.body}>
          <View style={styles.status}>
            <ShieldCheck size={24} color={pinSet ? colors.switchOn : colors.gray} />
            <View style={styles.flex}>
              <BoldText fontSize={16}>{pinSet ? t('pin.on') : t('pin.off')}</BoldText>
              <RegularText fontSize={13} color={colors.gray}>
                {t('pin.explain')}
              </RegularText>
            </View>
          </View>

          {mode === 'view' ? (
            pinSet ? (
              <>
                {bioAvailable ? (
                  <View style={styles.row}>
                    <Fingerprint size={20} color={colors.white} />
                    <View style={styles.flex}>
                      <MediumText fontSize={15}>{t('pin.useBiometrics', { method: bioName })}</MediumText>
                      <RegularText fontSize={12} color={colors.gray}>
                        {t('pin.biometricsHint', { method: bioName })}
                      </RegularText>
                    </View>
                    <Switch
                      value={bioOn}
                      onValueChange={(on) => {
                        if (on) reset('biometrics');
                        else void disableBiometrics().then(() => setBioOn(false));
                      }}
                      trackColor={{ true: colors.switchOn, false: colors.gray65 }}
                      ios_backgroundColor={colors.gray65}
                      thumbColor={colors.pureWhite}
                      accessibilityLabel={t('pin.useBiometrics', { method: bioName })}
                    />
                  </View>
                ) : (
                  <RegularText fontSize={13} color={colors.gray}>
                    {t('pin.noBiometrics')}
                  </RegularText>
                )}
                <Button title={t('pin.change')} variant="outline" icon={<KeyRound size={18} color={colors.white} />} onPress={() => reset('change')} />
                <Button title={t('pin.remove')} variant="outline" onPress={() => reset('remove')} />
              </>
            ) : (
              <Button title={t('pin.setUp')} icon={<KeyRound size={18} color={colors.black} />} onPress={() => reset('set')} />
            )
          ) : null}

          {mode === 'set' || mode === 'change' ? (
            <>
              {mode === 'change' ? <PinField label={t('pin.current')} value={current} onChange={setCurrent} /> : null}
              <PinField label={t('pin.new')} value={pin} onChange={setPin} />
              <PinField label={t('pin.again')} value={again} onChange={setAgain} error={mismatch ? t('pin.mismatch') : null} />
              <RegularText fontSize={12} color={colors.gray}>
                {t('pin.rules')}
              </RegularText>
              <Button title={t('common.save')} onPress={() => void save()} loading={busy} disabled={!newReady || (mode === 'change' && !PIN.test(current))} />
              <Button title={t('common.cancel')} variant="outline" onPress={() => reset('view')} />
            </>
          ) : null}

          {mode === 'remove' || mode === 'biometrics' ? (
            <>
              <PinField label={t('pin.current')} value={current} onChange={setCurrent} />
              <Button
                title={mode === 'remove' ? t('pin.remove') : t('pin.useBiometrics', { method: bioName })}
                variant={mode === 'remove' ? 'danger' : 'light'}
                onPress={mode === 'remove' ? remove : () => void turnOnBiometrics()}
                loading={busy}
                disabled={!PIN.test(current)}
              />
              <Button title={t('common.cancel')} variant="outline" onPress={() => reset('view')} />
            </>
          ) : null}
        </View>
      </KeyboardScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 16, paddingTop: 16 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14 },
});

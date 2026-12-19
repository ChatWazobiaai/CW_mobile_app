import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Mail, Phone } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { CountryPhoneField } from '@/components/CountryPhoneField';
import { BoldText, Button, KeyboardScreen, RegularText, Screen, ScreenHeader, TextField } from '@/components/ui';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setUser } from '@/store/slices/userSlice';
import { colors } from '@/theme';
import { defaultCountry, isPlausible, toE164, type Country } from '@/utils/countries';

const CODE = /^\d{6}$/;

/** Change my phone number or email: a code to the current one and a code to the new one. */
export default function ChangeContactScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: 'phone' | 'email' = params.kind === 'email' ? 'email' : 'phone';
  const user = useAppSelector((state) => state.user.user);
  const current = kind === 'phone' ? user?.phoneNumber : user?.email;

  const [country, setCountry] = useState<Country>(defaultCountry);
  const [value, setValue] = useState('');
  const [sentTo, setSentTo] = useState<{ old: string | null; new: string } | null>(null);
  const [oldCode, setOldCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [busy, setBusy] = useState(false);

  const target = kind === 'phone' ? toE164(country, value) : value.trim();
  const ready = kind === 'phone' ? isPlausible(country, value) : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

  const send = async () => {
    setBusy(true);
    try {
      const result = await api.startContactChange(kind, target);
      setSentTo(result.to);
      setOldCode('');
      setNewCode('');
      // Development servers return the codes so testing needs no real SMS or email.
      if (result.devCodes) {
        setOldCode(result.devCodes.old ?? '');
        setNewCode(result.devCodes.new);
      }
    } catch (error) {
      toast.showError(codeOf(error));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const updated = await api.confirmContactChange({ ...(sentTo?.old ? { oldCode } : {}), newCode });
      dispatch(setUser(updated));
      toast.show(kind === 'phone' ? t('contactChange.phoneChanged') : t('contactChange.emailChanged'), 'success');
      router.back();
    } catch (error) {
      toast.showError(codeOf(error));
    } finally {
      setBusy(false);
    }
  };

  const removeEmail = () =>
    dialog.confirm({
      title: t('contactChange.removeEmailTitle'),
      message: t('contactChange.removeEmailMessage'),
      confirmLabel: t('contactChange.removeEmail'),
      onConfirm: () =>
        void api
          .removeEmail()
          .then((updated) => {
            dispatch(setUser(updated));
            router.back();
          })
          .catch((error: unknown) => toast.showError(codeOf(error))),
    });

  const codesReady = CODE.test(newCode) && (!sentTo?.old || CODE.test(oldCode));
  const Icon = kind === 'phone' ? Phone : Mail;

  return (
    <Screen>
      <ScreenHeader title={kind === 'phone' ? t('contactChange.phoneTitle') : current ? t('contactChange.emailTitle') : t('contactChange.addEmailTitle')} />
      <KeyboardScreen>
        <View style={styles.body}>
          <View style={styles.current}>
            <Icon size={20} color={colors.gray} />
            <RegularText fontSize={14} color={colors.gray}>
              {current ? t('contactChange.current', { value: current }) : t('contactChange.noEmail')}
            </RegularText>
          </View>

          {sentTo === null ? (
            <>
              {kind === 'phone' ? (
                <CountryPhoneField country={country} onCountryChange={setCountry} value={value} onChangeText={setValue} autoFocus />
              ) : (
                <TextField label={t('contactChange.newEmail')} value={value} onChangeText={setValue} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoFocus />
              )}
              <RegularText fontSize={13} color={colors.gray}>
                {current ? t('contactChange.explainBoth') : t('contactChange.explainNew')}
              </RegularText>
              <Button title={t('contactChange.sendCodes')} onPress={() => void send()} loading={busy} disabled={!ready} />
              {kind === 'email' && current ? <Button variant="outline" title={t('contactChange.removeEmail')} onPress={removeEmail} /> : null}
            </>
          ) : (
            <>
              <BoldText fontSize={16}>{t('contactChange.enterCodes')}</BoldText>
              {sentTo.old ? (
                <TextField
                  label={t('contactChange.codeOld', { to: sentTo.old })}
                  value={oldCode}
                  onChangeText={(text) => setOldCode(text.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  maxLength={6}
                  autoFocus
                />
              ) : null}
              <TextField
                label={t('contactChange.codeNew', { to: sentTo.new })}
                value={newCode}
                onChangeText={(text) => setNewCode(text.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                maxLength={6}
                autoFocus={!sentTo.old}
              />
              <Button title={t('contactChange.confirm')} onPress={() => void confirm()} loading={busy} disabled={!codesReady} />
              <Button variant="outline" title={t('contactChange.resend')} onPress={() => void send()} disabled={busy} />
            </>
          )}
        </View>
      </KeyboardScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingTop: 16 },
  current: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

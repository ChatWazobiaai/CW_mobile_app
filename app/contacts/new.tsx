import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, KeyboardScreen, RegularText, Screen, ScreenHeader, TextField } from '@/components/ui';
import { errorMessage } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch } from '@/store/hooks';
import { addContact } from '@/store/slices/contactsSlice';
import { colors } from '@/theme';

/** Adds a contact by name and phone number without touching the device address book. */
export default function NewContactScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ name?: string; phone?: string }>();
  const [name, setName] = useState(typeof params.name === 'string' ? params.name : '');
  const [phone, setPhone] = useState(typeof params.phone === 'string' ? params.phone : '');
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const digits = phone.replace(/\D/g, '');
  const validPhone = digits.length >= 8 && digits.length <= 15;
  const validName = name.trim().length > 0;

  const save = async () => {
    setTouched(true);
    if (!validPhone || !validName || saving) return;
    setSaving(true);
    setError(null);
    const result = await dispatch(addContact({ contactName: name.trim(), phoneNumber: phone.trim() }));
    setSaving(false);
    if (addContact.rejected.match(result)) {
      setError(errorMessage(result.payload));
      return;
    }
    const saved = result.payload.find((contact) => contact.phoneNumber.replace(/\D/g, '').endsWith(digits.slice(-8)));
    toast.show(t(saved?.contactUserId ? 'contacts.savedOnApp' : 'contacts.saved', { name: name.trim() }), 'success');
    if (router.canGoBack()) router.back();
    else router.replace('/contacts');
  };

  return (
    <Screen>
      <ScreenHeader title={t('contacts.add')} />
      <KeyboardScreen>
        <View style={styles.form}>
          <RegularText fontSize={14} color={colors.gray}>
            {t('contacts.addHint')}
          </RegularText>
          <TextField
            label={t('contacts.name')}
            placeholder={t('contacts.namePlaceholder')}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            autoComplete="name"
            maxLength={80}
            error={touched && !validName ? t('contacts.nameRequired') : null}
            returnKeyType="next"
            autoFocus
          />
          <TextField
            label={t('auth.phoneLabel')}
            placeholder={t('auth.phonePlaceholder')}
            value={phone}
            onChangeText={(value) => {
              setPhone(value.replace(/[^\d+\s()-]/g, ''));
              setError(null);
            }}
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={20}
            error={touched && !validPhone ? t('auth.phoneInvalid') : error}
            returnKeyType="done"
            onSubmitEditing={() => void save()}
          />
          <Button title={t('common.save')} onPress={() => void save()} loading={saving} disabled={!digits || !name.trim()} />
        </View>
      </KeyboardScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 22, paddingTop: 12 },
});

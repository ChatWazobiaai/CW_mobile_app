import { useRouter } from '@/hooks/useRouter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AuthScaffold } from '@/components/AuthScaffold';
import { CountryPhoneField } from '@/components/CountryPhoneField';
import { Button } from '@/components/ui';
import { errorMessage } from '@/i18n';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearOtpError, sendOtp } from '@/store/slices/otpSlice';
import { defaultCountry, isPlausible, toE164, type Country } from '@/utils/countries';

export default function PhoneScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { sending, error } = useAppSelector((state) => state.otp);
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(defaultCountry);
  const [touched, setTouched] = useState(false);

  const digits = phone.replace(/\D/g, '');
  // A leading 0 (080…) is dropped after the country code: +234 80….
  const valid = isPlausible(country, phone);
  const fieldError = touched && !valid ? t('auth.phoneInvalid') : error ? errorMessage(error) : null;

  const submit = async () => {
    setTouched(true);
    if (!valid || sending) return;
    const result = await dispatch(sendOtp(toE164(country, phone)));
    if (sendOtp.fulfilled.match(result)) router.push('/otp');
  };

  return (
    <AuthScaffold
      step={1}
      title={t('auth.phoneTitle')}
      subtitle={t('auth.phoneSubtitle')}
      footer={<Button title={t('common.continue')} onPress={() => void submit()} loading={sending} disabled={!digits} />}
    >
      <CountryPhoneField
        country={country}
        onCountryChange={(next) => {
          setCountry(next);
          if (error) dispatch(clearOtpError());
        }}
        value={phone}
        onChangeText={(value) => {
          setPhone(value);
          if (error) dispatch(clearOtpError());
        }}
        error={fieldError}
        onSubmitEditing={() => void submit()}
        autoFocus
      />
    </AuthScaffold>
  );
}

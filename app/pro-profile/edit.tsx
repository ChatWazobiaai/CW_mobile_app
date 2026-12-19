import { useRouter } from '@/hooks/useRouter';
import { Plus, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { BoldText, Button, KeyboardScreen, MediumText, RegularText, Screen, ScreenHeader, TextField } from '@/components/ui';
import { setMyProProfile, useMyProProfile } from '@/hooks/useMyProProfile';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { useAppSelector } from '@/store/hooks';
import { codeOf } from '@/store/helpers';
import { colors, radius } from '@/theme';
import type { ProfileField, ProfileLink } from '@/types/shared';

const MAX_LINKS = 10;
const MAX_FIELDS = 15;

function PairRows<T extends ProfileLink | ProfileField>({
  rows,
  keys,
  labels,
  max,
  addLabel,
  removeLabel,
  onChange,
  valueProps,
}: {
  rows: T[];
  keys: [keyof T & string, keyof T & string];
  labels: [string, string];
  max: number;
  addLabel: string;
  removeLabel: string;
  onChange: (rows: T[]) => void;
  valueProps?: object;
}) {
  return (
    <View style={styles.pairs}>
      {rows.map((row, index) => (
        <View key={index} style={styles.pair}>
          <View style={styles.pairFields}>
            <TextField
              label={labels[0]}
              value={String(row[keys[0]])}
              maxLength={30}
              onChangeText={(text) => onChange(rows.map((item, i) => (i === index ? { ...item, [keys[0]]: text } : item)))}
            />
            <TextField
              label={labels[1]}
              value={String(row[keys[1]])}
              maxLength={keys[1] === 'url' ? 300 : 200}
              onChangeText={(text) => onChange(rows.map((item, i) => (i === index ? { ...item, [keys[1]]: text } : item)))}
              {...valueProps}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={removeLabel}
            hitSlop={8}
            onPress={() => onChange(rows.filter((_, i) => i !== index))}
            style={styles.remove}
          >
            <Trash2 size={18} color={colors.white} />
          </Pressable>
        </View>
      ))}
      {rows.length < max ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange([...rows, { [keys[0]]: '', [keys[1]]: '' } as unknown as T])}
          style={({ pressed }) => [styles.add, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Plus size={18} color={colors.white} />
          <MediumText fontSize={14}>{addLabel}</MediumText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Set up or change my professional profile (digital business card). */
export default function ProProfileEditScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const user = useAppSelector((state) => state.user.user);
  const { profile, loaded } = useMyProProfile();

  const [title, setTitle] = useState('');
  const [bio, setBio] = useState('');
  const [website, setWebsite] = useState('');
  const [socials, setSocials] = useState<ProfileLink[]>([]);
  const [showPhone, setShowPhone] = useState(false);
  const [phone, setPhone] = useState(user?.phoneNumber ?? '');
  const [email, setEmail] = useState('');
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [saving, setSaving] = useState(false);
  const [filled, setFilled] = useState(false);

  // Fill the form once the saved profile is known.
  useEffect(() => {
    if (!loaded || filled) return;
    setFilled(true);
    if (!profile) return;
    setTitle(profile.title);
    setBio(profile.bio);
    setWebsite(profile.website ?? '');
    setSocials(profile.socials);
    setShowPhone(profile.phone !== null);
    if (profile.phone) setPhone(profile.phone);
    setEmail(profile.email ?? '');
    setFields(profile.fields);
  }, [filled, loaded, profile]);

  const emailInvalid = email.trim() !== '' && !/^\S+@\S+\.\S+$/.test(email.trim());
  const canSave = title.trim().length > 0 && !emailInvalid && !saving;

  const save = async () => {
    setSaving(true);
    try {
      const saved = await api.saveProProfile({
        title: title.trim(),
        bio: bio.trim(),
        website: website.trim() || null,
        socials: socials.filter((row) => row.label.trim() && row.url.trim()),
        phone: showPhone && phone.trim() ? phone.trim() : null,
        email: email.trim() || null,
        fields: fields.filter((row) => row.label.trim() && row.value.trim()),
      });
      // Every screen (the chat @share menu included) sees the new profile straight away.
      setMyProProfile(saved);
      toast.show(t('proProfile.saved'), 'success');
      router.back();
    } catch (error) {
      toast.showError(codeOf(error));
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    dialog.confirm({
      title: t('proProfile.removeTitle'),
      message: t('proProfile.removeMessage'),
      confirmLabel: t('proProfile.remove'),
      onConfirm: () => {
        void api
          .deleteProProfile()
          .then(() => {
            setMyProProfile(null);
            router.back();
          })
          .catch((error: unknown) => toast.showError(codeOf(error)));
      },
    });

  return (
    <Screen>
      <ScreenHeader title={profile ? t('proProfile.editTitle') : t('proProfile.setupTitle')} />
      <KeyboardScreen>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <RegularText color={colors.gray}>{t('proProfile.intro')}</RegularText>

          <TextField label={t('proProfile.jobTitle')} value={title} onChangeText={setTitle} maxLength={80} placeholder={t('proProfile.jobTitlePlaceholder')} placeholderTextColor={colors.gray} />
          <TextField label={t('proProfile.bio')} value={bio} onChangeText={setBio} maxLength={500} multiline style={styles.bio} />
          <TextField label={t('proProfile.website')} value={website} onChangeText={setWebsite} autoCapitalize="none" keyboardType="url" maxLength={300} />
          <TextField
            label={t('proProfile.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            maxLength={120}
            error={emailInvalid ? t('proProfile.emailInvalid') : null}
          />

          <View style={styles.toggleRow}>
            <View style={styles.flex}>
              <MediumText fontSize={15}>{t('proProfile.showPhone')}</MediumText>
              <RegularText fontSize={12} color={colors.gray}>
                {showPhone ? t('proProfile.phoneShown') : t('proProfile.phoneHidden')}
              </RegularText>
            </View>
            <Switch
              value={showPhone}
              onValueChange={setShowPhone}
              trackColor={{ true: colors.switchOn, false: colors.gray65 }}
              ios_backgroundColor={colors.gray65}
              thumbColor={colors.pureWhite}
              accessibilityLabel={t('proProfile.showPhone')}
            />
          </View>
          {showPhone ? <TextField label={t('proProfile.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={20} /> : null}

          <BoldText fontSize={17}>{t('proProfile.socials')}</BoldText>
          <PairRows
            rows={socials}
            keys={['label', 'url']}
            labels={[t('proProfile.socialName'), t('proProfile.socialLink')]}
            max={MAX_LINKS}
            addLabel={t('proProfile.addSocial')}
            removeLabel={t('proProfile.removeRow')}
            onChange={setSocials}
            valueProps={{ autoCapitalize: 'none', keyboardType: 'url' }}
          />

          <BoldText fontSize={17}>{t('proProfile.customFields')}</BoldText>
          <RegularText fontSize={13} color={colors.gray}>
            {t('proProfile.customHint')}
          </RegularText>
          <PairRows
            rows={fields}
            keys={['label', 'value']}
            labels={[t('proProfile.fieldLabel'), t('proProfile.fieldValue')]}
            max={MAX_FIELDS}
            addLabel={t('proProfile.addField')}
            removeLabel={t('proProfile.removeRow')}
            onChange={setFields}
          />

          <Button title={t('common.save')} onPress={save} loading={saving} disabled={!canSave} />
          {profile ? <Button title={t('proProfile.remove')} variant="outline" onPress={remove} /> : null}
        </ScrollView>
      </KeyboardScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 16, paddingTop: 16, paddingBottom: 40 },
  bio: { minHeight: 90, textAlignVertical: 'top' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14 },
  pairs: { gap: 12 },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pairFields: { flex: 1, gap: 8 },
  remove: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
});

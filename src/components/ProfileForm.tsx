import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AvatarPicker, Button, TextField } from '@/components/ui';
import { usePickImage } from '@/hooks/usePickImage';
import { errorMessage } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { toApiError } from '@/services/api';
import { uploadFile } from '@/services/uploads';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { updateProfile } from '@/store/slices/userSlice';

interface ProfileFormProps {
  submitLabel: string;
  onSaved?: () => void;
}

/**
 * Name and photo editor shared by onboarding and the profile settings screen. The fields
 * and the save button are returned separately so a screen can pin the button above the keyboard.
 */
export function useProfileForm({ submitLabel, onSaved }: ProfileFormProps): { fields: ReactNode; button: ReactNode } {
  const { t } = useTranslation();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const pickImage = usePickImage();
  const user = useAppSelector((state) => state.user.user);
  const updating = useAppSelector((state) => state.user.updating);
  const [name, setName] = useState(user?.username ?? '');
  const [photo, setPhoto] = useState<string | null>(user?.profilePictureUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const trimmed = name.trim();
  const valid = trimmed.length >= 3;

  const choosePhoto = async () => {
    const picked = await pickImage({ source: 'library', square: true });
    if (!picked) return;
    setUploading(true);
    try {
      const uploaded = await uploadFile(picked.file, 'avatar');
      setPhoto(uploaded.url);
    } catch (error) {
      toast.showError(toApiError(error).code);
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    setTouched(true);
    if (!valid) return;
    const result = await dispatch(updateProfile({ username: trimmed, profilePictureUrl: photo }));
    if (updateProfile.fulfilled.match(result)) onSaved?.();
    else setServerError(errorMessage(result.payload));
  };

  const fields = (
    <View style={styles.form}>
      <AvatarPicker
        uri={photo}
        name={trimmed}
        label={photo ? t('auth.changePhoto') : t('auth.addPhoto')}
        busy={uploading}
        onPress={() => void choosePhoto()}
      />
      <TextField
        label={t('auth.usernameLabel')}
        placeholder={t('auth.usernamePlaceholder')}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setServerError(null);
        }}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={40}
        error={touched && !valid ? t('auth.usernameTooShort') : serverError}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
    </View>
  );
  const button = (
    <Button title={submitLabel} onPress={() => void submit()} loading={updating} disabled={uploading || !trimmed} />
  );
  return { fields, button };
}

/** Fields followed by the save button, for screens that scroll as a whole. */
export function ProfileForm(props: ProfileFormProps) {
  const { fields, button } = useProfileForm(props);
  return (
    <View style={styles.form}>
      {fields}
      {button}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 22 },
});

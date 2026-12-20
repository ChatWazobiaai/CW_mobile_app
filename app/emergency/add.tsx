import { useTranslation } from 'react-i18next';

import { ContactPicker } from '@/components/ContactPicker';
import { Screen, ScreenHeader } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { updateProfile } from '@/store/slices/userSlice';

import { MAX_EMERGENCY } from '@/utils/emergency';

const NONE: string[] = [];

/** Pick someone on ChatWazobia to add to the emergency contacts. */
export default function AddEmergencyContactScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const ids = useAppSelector((state) => state.user.user?.emergencyContacts ?? NONE);

  return (
    <Screen>
      <ScreenHeader title={t('emergency.add')} />
      <ContactPicker
        showInvites={false}
        recentFirst
        emptyText={t('emergency.noContacts')}
        onPick={(contact) => {
          const id = contact.contactUserId;
          if (!id) return;
          if (ids.includes(id)) {
            toast.show(t('emergency.already', { name: contact.contactName }), 'info');
            return;
          }
          if (ids.length >= MAX_EMERGENCY) {
            toast.show(t('emergency.full', { count: MAX_EMERGENCY }), 'info');
            return;
          }
          void dispatch(updateProfile({ emergencyContacts: [...ids, id] })).then((result) => {
            if (updateProfile.rejected.match(result)) {
              toast.showError(result.payload);
              return;
            }
            toast.show(t('emergency.added', { name: contact.contactName }), 'success');
            router.back();
          });
        }}
      />
    </Screen>
  );
}

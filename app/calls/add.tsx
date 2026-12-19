import { useRouter } from '@/hooks/useRouter';
import { useTranslation } from 'react-i18next';

import { ContactPicker } from '@/components/ContactPicker';
import { Screen, ScreenHeader } from '@/components/ui';
import { useCall } from '@/providers/CallProvider';
import { useGroupCall } from '@/providers/GroupCallProvider';
import { useToast } from '@/providers/ToastProvider';
import type { ContactEntry } from '@/types/shared';

/** Picks someone to ring into the call that's going on now. */
export default function AddToCallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { call } = useCall();
  const { groupCall, addPeople } = useGroupCall();

  const pick = (contact: ContactEntry) => {
    const id = contact.contactUserId;
    if (!id) return;
    // Back to the call first: the one-to-one screen hands over to the group screen itself.
    if (router.canGoBack()) router.back();
    void addPeople([id]).then((ok) => {
      if (ok) toast.show(t('calls.addRinging', { name: contact.contactName }), 'success');
    });
  };

  const inCall = new Set<string>([
    ...(call?.session.peer ? [call.session.peer._id] : []),
    ...(groupCall?.members.map((member) => member.peer._id) ?? []),
  ]);

  return (
    <Screen>
      <ScreenHeader title={t('calls.addTitle')} subtitle={t('calls.addSubtitle')} />
      <ContactPicker
        showInvites={false}
        recentFirst
        onPick={(contact) => {
          if (contact.contactUserId && !inCall.has(contact.contactUserId)) pick(contact);
        }}
        emptyText={t('calls.noContacts')}
      />
    </Screen>
  );
}

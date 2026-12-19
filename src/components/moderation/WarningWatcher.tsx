import { useRouter } from '@/hooks/useRouter';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useWarningFeed } from '@/hooks/useModeration';
import { useDialog } from '@/providers/DialogProvider';
import { useAppSelector } from '@/store/hooks';

/** Shows a new warning the moment it arrives, with a way to read it in full. */
export function WarningWatcher() {
  const { t } = useTranslation();
  const router = useRouter();
  const dialog = useDialog();
  const signedIn = useAppSelector((state) => state.user.status === 'authenticated');

  const onNew = useCallback(() => {
    dialog.show({
      title: t('warnings.newTitle'),
      message: t('warnings.newMessage'),
      actions: [
        { label: t('warnings.read'), onPress: () => router.push('/settings/warnings') },
        { label: t('common.close'), style: 'cancel' },
      ],
    });
  }, [dialog, router, t]);

  useWarningFeed(onNew, signedIn);
  return null;
}

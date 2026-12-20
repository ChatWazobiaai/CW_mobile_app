import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useRouter } from '@/hooks/useRouter';
import { useDialog } from '@/providers/DialogProvider';
import { getSocket } from '@/services/socket';
import { setWaitingTap } from '@/services/tapIncoming';
import type { TapRequest } from '@/types/shared';

/**
 * Someone nearby found me in TapConnect while I'm elsewhere in the app: ask whether to see the
 * request. "See request" opens TapConnect on it; "Not now" declines it. The TapConnect screen
 * handles requests itself while it's open.
 */
export function useTapIncoming(enabled: boolean): void {
  const { t } = useTranslation();
  const dialog = useDialog();
  const router = useRouter();
  const pathname = usePathname();
  const onTapScreen = useRef(false);
  onTapScreen.current = pathname === '/tapconnect';

  useEffect(() => {
    if (!enabled) return undefined;
    const socket = getSocket();
    let current: string | null = null;
    const onIncoming = (request: TapRequest) => {
      if (onTapScreen.current) return;
      current = request.requestId;
      const name = request.from.name || t('tapConnect.someone');
      dialog.show({
        title: t('tapConnect.incomingTitle', { name }),
        message: t('tapConnect.passivePrompt'),
        actions: [
          {
            label: t('tapConnect.seeRequest'),
            onPress: () => {
              setWaitingTap(request);
              router.push('/tapconnect');
            },
          },
          {
            label: t('tapConnect.notNow'),
            style: 'cancel',
            onPress: () => socket.emit('tap:respond', { requestId: request.requestId, accept: false, fields: [] }, () => undefined),
          },
        ],
      });
    };
    const onCancelled = ({ requestId }: { requestId: string }) => {
      if (requestId === current) setWaitingTap(null);
    };
    socket.on('tap:incoming', onIncoming);
    socket.on('tap:cancelled', onCancelled);
    return () => {
      socket.off('tap:incoming', onIncoming);
      socket.off('tap:cancelled', onCancelled);
    };
  }, [dialog, enabled, router, t]);
}

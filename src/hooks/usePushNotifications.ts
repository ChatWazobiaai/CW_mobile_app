import { useRouter } from '@/hooks/useRouter';
import { useEffect, useRef } from 'react';

import { launchTap, onNotificationTap, registerForPush, type NotificationTap } from '@/services/notifications';
import { connectSocket } from '@/services/socket';

/**
 * Registers this phone for push once the user is signed in, and opens the right screen when a
 * notification is tapped — while the app runs, or when the tap is what launched it.
 */
export function usePushNotifications(ready: boolean): void {
  const router = useRouter();
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (ready) void registerForPush();
  }, [ready]);

  useEffect(() => {
    if (!ready) return undefined;

    const open = ({ identifier, data }: NotificationTap) => {
      // The same tap can arrive both as the launch response and as a live event.
      if (handled.current.has(identifier) || !data) return;
      handled.current.add(identifier);
      switch (data.kind) {
        case 'message':
          router.push({ pathname: '/chat/[id]', params: { id: data.groupId } });
          break;
        case 'call':
          // The live connection re-delivers a call that is still ringing and opens the call screen.
          connectSocket();
          break;
        case 'groupCall':
          // Reconnecting re-rings a call still in progress; the group's chat offers "Join" too.
          connectSocket();
          // A conference belongs to no group, so there is no chat to open.
          if (data.groupId) router.push({ pathname: '/chat/[id]', params: { id: data.groupId } });
          break;
        case 'missedCall':
        case 'scheduledCall':
          router.push('/calls');
          break;
        case 'announcement':
          // Only screens inside the app, never a web address.
          if (data.route && /^\/[a-z0-9\-/]*$/i.test(data.route)) router.push(data.route as never);
          break;
        case 'warning':
          router.push('/settings/warnings');
          break;
      }
    };

    // A tap that launched the app from closed.
    void launchTap().then((tap) => {
      if (tap) open(tap);
    });
    return onNotificationTap(open);
  }, [ready, router]);
}

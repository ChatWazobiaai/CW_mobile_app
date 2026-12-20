import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/providers/ToastProvider';
import { protectScreen } from '@/services/screenCapture';
import { getSocket } from '@/services/socket';

/**
 * Keeps the whole app out of screenshots and screen recordings, and tells me when someone in one
 * of my chats tries to capture it.
 */
export function ScreenGuard() {
  const { t } = useTranslation();
  const toast = useToast();

  useEffect(() => {
    void protectScreen();
  }, []);

  useEffect(() => {
    const socket = getSocket();
    const onAttempt = (payload: { name: string; kind: 'screenshot' | 'recording' }) => {
      toast.show(t(payload.kind === 'recording' ? 'chat.captureRecording' : 'chat.captureScreenshot', { name: payload.name }), 'error');
    };
    socket.on('captureAttempt', onAttempt);
    return () => {
      socket.off('captureAttempt', onAttempt);
    };
  }, [t, toast]);

  return null;
}

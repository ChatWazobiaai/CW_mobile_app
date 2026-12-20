import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getSocket } from '@/services/socket';
import { currentSpot } from '@/services/tapLocation';

const EVERY_MS = 3 * 60_000;

/**
 * While the app is open, tell the server where this phone is so people within 50 m can find it in
 * TapConnect. Only when location is already allowed (never asks) and the person is findable.
 */
export function useTapPresence(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return undefined;
    const socket = getSocket();
    let timer: ReturnType<typeof setInterval> | null = null;
    const send = () => {
      if (AppState.currentState !== 'active') return;
      void currentSpot(false).then((spot) => {
        if (spot) socket.emit('tap:here', spot, () => undefined);
      });
    };
    const start = () => {
      send();
      if (!timer) timer = setInterval(send, EVERY_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    start();
    socket.on('connect', send);
    const subscription = AppState.addEventListener('change', (state) => (state === 'active' ? start() : stop()));
    return () => {
      stop();
      socket.off('connect', send);
      subscription.remove();
    };
  }, [enabled]);
}

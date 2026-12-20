import { useCallback, useEffect, useState } from 'react';

import { api } from '@/services/api';
import { getSocket } from '@/services/socket';
import type { GroupInvitation } from '@/types/shared';

const NONE: GroupInvitation[] = [];

/**
 * Groups waiting for my yes (people whose setting asks first get these instead of being added),
 * kept current when a new one arrives or one is answered on another device.
 */
export function useGroupInvitations() {
  const [items, setItems] = useState<GroupInvitation[]>(NONE);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setItems(await api.groupInvitations());
    } catch {
      // Offline: keep what we had; the next change or visit loads again.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const socket = getSocket();
    const onChange = () => void refresh();
    socket.on('groupInvitations', onChange);
    return () => {
      socket.off('groupInvitations', onChange);
    };
  }, [refresh]);

  return { items, setItems, loaded, refresh };
}

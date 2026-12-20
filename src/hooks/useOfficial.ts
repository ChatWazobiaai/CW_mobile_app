import { useCallback, useEffect, useState } from 'react';

import { api } from '@/services/api';
import { getSocket } from '@/services/socket';
import type { OfficialSummary } from '@/types/shared';

/** The official ChatWazobia AI chat for the chat list: hidden unless it's public or I test it. */
export function useOfficial() {
  const [summary, setSummary] = useState<OfficialSummary | null>(null);

  const refresh = useCallback(async () => {
    try {
      setSummary(await api.officialSummary());
    } catch {
      // Offline: keep what we had.
    }
  }, []);

  useEffect(() => {
    void refresh();
    const socket = getSocket();
    const onChanged = () => void refresh();
    socket.on('official:message', onChanged);
    socket.on('official:changed', onChanged);
    socket.on('connect', onChanged);
    return () => {
      socket.off('official:message', onChanged);
      socket.off('official:changed', onChanged);
      socket.off('connect', onChanged);
    };
  }, [refresh]);

  return { summary, refresh };
}

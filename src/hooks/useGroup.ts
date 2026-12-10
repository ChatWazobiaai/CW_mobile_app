import { useCallback, useEffect, useState } from 'react';

import type { LocalErrorCode } from '@/i18n';
import { api, toApiError } from '@/services/api';
import { getSocket } from '@/services/socket';
import { useAppSelector } from '@/store/hooks';
import type { GroupDetail } from '@/types/shared';

/** A group's details, kept current when members, roles or teams change. `groupId` null skips loading. */
export function useGroup(groupId: string | null) {
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [error, setError] = useState<LocalErrorCode | null>(null);
  // The conversation entry changes whenever the group's name or members change.
  const stamp = useAppSelector((state) =>
    groupId ? state.conversations.items.find((item) => item.messagesArrayID === `g${groupId}`)?.group : undefined,
  );

  const refresh = useCallback(async () => {
    if (!groupId) return;
    try {
      setGroup(await api.getGroup(groupId));
      setError(null);
    } catch (caught) {
      setError(toApiError(caught).code as LocalErrorCode);
    }
  }, [groupId]);

  useEffect(() => {
    void refresh();
  }, [refresh, stamp?.memberCount, stamp?.name, stamp?.myRole]);

  useEffect(() => {
    if (!groupId) return;
    const socket = getSocket();
    const onUpdate = ({ groupId: changed }: { groupId: string }) => {
      if (changed === groupId) void refresh();
    };
    socket.on('groupUpdated', onUpdate);
    return () => {
      socket.off('groupUpdated', onUpdate);
    };
  }, [groupId, refresh]);

  return { group, setGroup, error, refresh };
}

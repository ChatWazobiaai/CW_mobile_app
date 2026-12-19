import { useMemo } from 'react';

import { useStudioJobs } from '@/providers/StudioJobsProvider';
import { useAppSelector } from '@/store/hooks';
import { isMissedCall } from '@/store/slices/callsSlice';

/** What waits for me on the home wheel: unread messages, missed calls not yet seen, finished creations. */
export function useHomeCounts() {
  const unread = useAppSelector((state) => state.conversations.items.reduce((sum, chat) => sum + (chat.unreadCount || 0), 0));
  const missed = useAppSelector((state) => {
    const seen = state.calls.seenAt;
    return state.calls.items.filter((call) => isMissedCall(call) && (!seen || call.startedAt > seen)).length;
  });
  const { unseen: studio } = useStudioJobs();
  return useMemo(() => ({ chat: unread, calls: missed, studio, total: unread + missed + studio }), [missed, studio, unread]);
}

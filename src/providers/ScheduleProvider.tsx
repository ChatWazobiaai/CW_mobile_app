import { CalendarClock, Phone, Video } from 'lucide-react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/services/api';
import { getSocket } from '@/services/socket';
import { useAppSelector } from '@/store/hooks';
import { colors } from '@/theme';
import type { ScheduleCallInput, ScheduledCall } from '@/types/shared';
import { formatScheduleTime } from '@/utils/time';

import { useCall } from './CallProvider';
import { useDialog } from './DialogProvider';

interface ScheduleApi {
  /** Upcoming calls, soonest first. */
  items: ScheduledCall[];
  refresh: () => Promise<void>;
  schedule: (input: ScheduleCallInput) => Promise<ScheduledCall>;
  cancel: (id: string) => Promise<void>;
  /** Starts the booked call now (only when the other person is on ChatWazobia). */
  join: (item: ScheduledCall) => void;
}

const ScheduleContext = createContext<ScheduleApi | null>(null);

const sortByTime = (list: ScheduledCall[]) => [...list].sort((a, b) => a.at.localeCompare(b.at));

/** Keeps the list of scheduled calls current and shows the "starting soon" and "starting now" reminders. */
export function ScheduleProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const dialog = useDialog();
  const { startCall, call } = useCall();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  const [items, setItems] = useState<ScheduledCall[]>([]);
  // Reminders wait while a call is in progress; read through a ref so listeners stay put.
  const inCall = useRef(false);
  inCall.current = call !== null && call.phase !== 'ended';

  const refresh = useCallback(async () => {
    try {
      setItems(sortByTime(await api.scheduledCalls()));
    } catch {
      // Keep what is shown; the next refresh or socket event brings it up to date.
    }
  }, []);

  const join = useCallback(
    (item: ScheduledCall) => {
      if (item.peer) void startCall(item.peer, item.type);
    },
    [startCall],
  );

  const schedule = useCallback(async (input: ScheduleCallInput) => {
    const created = await api.scheduleCall(input);
    setItems((current) => sortByTime([...current.filter((item) => item._id !== created._id), created]));
    return created;
  }, []);

  const cancel = useCallback(async (id: string) => {
    await api.cancelScheduledCall(id);
    setItems((current) => current.filter((item) => item._id !== id));
  }, []);

  useEffect(() => {
    if (!userId) {
      setItems([]);
      return undefined;
    }
    void refresh();
    const socket = getSocket();

    const onChanged = ({ id, scheduledCall }: { id: string; scheduledCall: ScheduledCall | null }) => {
      setItems((current) => {
        const others = current.filter((item) => item._id !== id);
        return scheduledCall ? sortByTime([...others, scheduledCall]) : others;
      });
    };

    const onReminder = ({ scheduledCall, when }: { scheduledCall: ScheduledCall; when: 'soon' | 'due' }) => {
      if (inCall.current) return;
      const name = scheduledCall.peer?.name || scheduledCall.contactName;
      const canCall = Boolean(scheduledCall.peer);
      dialog.show({
        title: t(when === 'due' ? 'schedule.dueTitle' : 'schedule.soonTitle', { name }),
        message: [formatScheduleTime(scheduledCall.at), scheduledCall.note].filter(Boolean).join('\n'),
        actions: [
          ...(canCall
            ? [
                {
                  label: t(scheduledCall.type === 'video' ? 'calls.newVideo' : 'calls.newVoice'),
                  style: 'default' as const,
                  icon:
                    scheduledCall.type === 'video' ? (
                      <Video size={18} color={colors.black} />
                    ) : (
                      <Phone size={18} color={colors.black} />
                    ),
                  onPress: () => join(scheduledCall),
                },
              ]
            : []),
          { label: t(canCall ? 'schedule.later' : 'common.close'), style: 'cancel' as const, icon: <CalendarClock size={18} color={colors.white} /> },
        ],
      });
    };

    socket.on('connect', refresh);
    socket.on('schedule:changed', onChanged);
    socket.on('schedule:reminder', onReminder);
    return () => {
      socket.off('connect', refresh);
      socket.off('schedule:changed', onChanged);
      socket.off('schedule:reminder', onReminder);
    };
  }, [dialog, join, refresh, t, userId]);

  const value = useMemo<ScheduleApi>(() => ({ items, refresh, schedule, cancel, join }), [cancel, items, join, refresh, schedule]);
  return <ScheduleContext.Provider value={value}>{children}</ScheduleContext.Provider>;
}

export function useSchedule(): ScheduleApi {
  const context = useContext(ScheduleContext);
  if (!context) throw new Error('useSchedule must be used inside ScheduleProvider');
  return context;
}

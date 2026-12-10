import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { getSocket } from '@/services/socket';
import { editImage, type LocalFile } from '@/services/uploads';
import { useAppSelector } from '@/store/hooks';
import type { Creation, StudioJob, StudioQuota } from '@/types/shared';

type CreationListener = (creation: Creation) => void;

interface StudioJobsValue {
  /** Pictures still being made, newest first. */
  jobs: StudioJob[];
  /** Today's allowance as last reported by the server; null until known. */
  quota: StudioQuota | null;
  setQuota: (quota: StudioQuota) => void;
  /** Starts a picture from a prompt, or from a reference photo when `file` is given. */
  start: (prompt: string, file?: LocalFile) => Promise<boolean>;
  /** Called with every finished picture. Returns the unsubscribe function. */
  onCreation: (listener: CreationListener) => () => void;
  /** While the Studio is on screen it shows finished pictures itself, so no toast is needed. */
  setWatching: (watching: boolean) => void;
}

const StudioJobsContext = createContext<StudioJobsValue | null>(null);

/**
 * Keeps track of Studio pictures being made on the server. It lives above the navigator, so a
 * picture keeps going (and is announced) when the user leaves the Studio; pictures that finish
 * while the app is closed are simply in the user's creations next time.
 */
export function StudioJobsProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const toast = useToast();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  const [jobs, setJobs] = useState<StudioJob[]>([]);
  const [quota, setQuota] = useState<StudioQuota | null>(null);
  const listeners = useRef(new Set<CreationListener>());
  const watching = useRef(false);

  const refresh = useCallback(() => {
    api
      .getStudioJobs()
      .then((result) => {
        setJobs(result.jobs);
        setQuota(result.quota);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!userId) {
      setJobs([]);
      setQuota(null);
      return undefined;
    }
    const socket = getSocket();
    // Also on every reconnect: a job may have finished while the socket was down.
    socket.on('connect', refresh);
    if (socket.connected) refresh();

    socket.on('studio:progress', (job) => {
      setJobs((current) => current.map((item) => (item._id === job._id ? job : item)));
    });
    socket.on('studio:done', ({ jobId, creation, quota: next }) => {
      setJobs((current) => current.filter((item) => item._id !== jobId));
      setQuota(next);
      listeners.current.forEach((listener) => listener(creation));
      if (!watching.current) toast.show(t('studio.ready'), 'success');
    });
    socket.on('studio:failed', ({ jobId, code, quota: next }) => {
      setJobs((current) => current.filter((item) => item._id !== jobId));
      setQuota(next);
      toast.showError(code);
    });
    return () => {
      socket.off('connect', refresh);
      socket.off('studio:progress');
      socket.off('studio:done');
      socket.off('studio:failed');
    };
  }, [refresh, t, toast, userId]);

  const start = useCallback(
    async (prompt: string, file?: LocalFile) => {
      try {
        const result = file ? await editImage(file, prompt) : await api.generateImage(prompt);
        setJobs((current) => [result.job, ...current.filter((item) => item._id !== result.job._id)]);
        setQuota(result.quota);
        return true;
      } catch (error) {
        const { code } = toApiError(error);
        toast.showError(code);
        if (code === 'DAILY_LIMIT_REACHED') refresh();
        return false;
      }
    },
    [refresh, toast],
  );

  const onCreation = useCallback((listener: CreationListener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const setWatching = useCallback((value: boolean) => {
    watching.current = value;
  }, []);

  const value = useMemo(
    () => ({ jobs, quota, setQuota, start, onCreation, setWatching }),
    [jobs, quota, start, onCreation, setWatching],
  );

  return <StudioJobsContext.Provider value={value}>{children}</StudioJobsContext.Provider>;
}

export function useStudioJobs(): StudioJobsValue {
  const value = useContext(StudioJobsContext);
  if (!value) throw new Error('useStudioJobs must be used inside StudioJobsProvider');
  return value;
}

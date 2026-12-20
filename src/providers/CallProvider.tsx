import { requestRecordingPermissionsAsync } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from '@/hooks/useRouter';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { screenShareBlockedOnSimulator } from '@/services/screenShare';
import { useTranslation } from 'react-i18next';

import { api, toApiError } from '@/services/api';
import { stopPlayback } from '@/services/audioPlayback';
import { CallEngine, type ConnectionQuality } from '@/services/callEngine';
import { CaptionLink } from '@/services/captions';
import { dismissCallNotifications, onMissedCallPush } from '@/services/notifications';
import { getSocket, withAck } from '@/services/socket';
import { callAudio, callsSupported } from '@/services/webrtc';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchCalls } from '@/store/slices/callsSlice';
import type { CallCaption, CallEndReason, CallSession, CallSignal, CallType, ConversationPeer } from '@/types/shared';

import { ringNatively, showOverLockScreen, stopNativeRinging } from '@/services/incomingCall';
import { useToast } from './ToastProvider';

export type CallPhase = 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended';

export interface LiveCall {
  /** I am sharing my screen in place of (or, on a voice call, as) my picture. */
  sharingScreen?: boolean;
  /** The other person is sharing their screen: it fills my call screen. */
  peerSharingScreen?: boolean;
  /** The other person asked to share their screen (I started the call): waiting for my Allow / Decline. */
  screenAsked?: boolean;
  /** The other person asked to turn this voice call into a video call: waiting for my answer. */
  videoAsked?: boolean;
  /** I asked them for something (video or my screen) and am waiting for their answer. */
  waitingFor?: 'video' | 'screen' | null;
  session: CallSession;
  direction: 'incoming' | 'outgoing';
  phase: CallPhase;
  endReason: CallEndReason | 'unavailable' | null;
  muted: boolean;
  cameraOff: boolean;
  speakerOn: boolean;
  frontCamera: boolean;
  peerMuted: boolean;
  peerCameraOff: boolean;
  localStreamURL: string | null;
  remoteStreamURL: string | null;
  quality: ConnectionQuality;
  /** I asked for captions of what the other person says. */
  captionsOn: boolean;
  /** The other person asked for captions of what I say, so my speech is being transcribed. */
  peerCaptionsOn: boolean;
  /** Latest captions of the other person, oldest first. */
  captions: CallCaption[];
  /** The connection dropped and is being restored. */
  reconnecting: boolean;
  /** Epoch ms at which media started flowing. */
  connectedAt: number | null;
  durationSeconds: number;
}

interface CallApi {
  call: LiveCall | null;
  supported: boolean;
  startCall: (peer: ConversationPeer, type: CallType) => Promise<void>;
  accept: () => Promise<void>;
  hangup: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  /** Voice call only: turns my camera on, making it a video call for both of us. */
  upgradeToVideo: () => void;
  /** Voice call: asks the other person to switch to video; their yes turns my camera on. */
  requestVideo: () => void;
  /** Answers the other person's request to switch to video. */
  answerVideo: (allow: boolean) => void;
  /** Starts or stops sharing my screen (Android, video calls). Without the caller's approval it asks first. */
  toggleScreenShare: () => void;
  /** The caller answers the other person's request to share their screen. */
  answerScreen: (allow: boolean) => void;
  switchCamera: () => void;
  toggleSpeaker: () => void;
  toggleCaptions: () => void;
}

const CallContext = createContext<CallApi | null>(null);

const ENDED_SCREEN_MS = 1800;

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);

  const [call, setCall] = useState<LiveCall | null>(null);
  const callRef = useRef<LiveCall | null>(null);
  const engineRef = useRef<CallEngine | null>(null);
  const queuedSignals = useRef<CallSignal[]>([]);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Set while a call is being placed or answered, so a double tap cannot start two. */
  const busy = useRef(false);
  const captionLink = useRef<CaptionLink | null>(null);

  const update = useCallback((next: LiveCall | null | ((current: LiveCall | null) => LiveCall | null)) => {
    const value = typeof next === 'function' ? next(callRef.current) : next;
    const before = callRef.current;
    // Stop the native ring once the call is answered, declined or gone.
    if (before?.phase === 'incoming' && (value?.phase !== 'incoming' || value.session.callId !== before.session.callId)) {
      stopNativeRinging(before.session.callId);
    }
    // The screen may show over the lock screen only while a call is live.
    if (before && (!value || value.phase === 'ended')) showOverLockScreen(false);
    callRef.current = value;
    setCall(value);
  }, []);

  // While connected, tell the server every 10 s that this call is still alive.
  const liveCallId = call && (call.phase === 'active' || call.phase === 'connecting') ? call.session.callId : null;
  useEffect(() => {
    if (!liveCallId) return undefined;
    const beat = () => {
      const socket = getSocket();
      if (socket.connected) socket.emit('call:heartbeat', { callId: liveCallId });
    };
    beat();
    const timer = setInterval(beat, 10_000);
    return () => clearInterval(timer);
  }, [liveCallId]);

  const patch = useCallback(
    (callId: string, changes: Partial<LiveCall>) => {
      update((current) => (current && current.session.callId === callId ? { ...current, ...changes } : current));
    },
    [update],
  );

  /** True while `callId` is still the current, unfinished call (it may end during an await). */
  const isLive = useCallback((callId: string): boolean => {
    const current = callRef.current;
    return current !== null && current.session.callId === callId && current.phase !== 'ended';
  }, []);

  const stopTranscribing = useCallback(() => {
    captionLink.current?.close();
    captionLink.current = null;
  }, []);

  const releaseMedia = useCallback(() => {
    captionLink.current?.close();
    captionLink.current = null;
    engineRef.current?.close();
    engineRef.current = null;
    queuedSignals.current = [];
    callAudio.stopRingtone();
  }, []);

  /** Moves the call to its final state, frees the devices and clears it shortly after. */
  const finish = useCallback(
    (callId: string, reason: LiveCall['endReason'], durationSeconds?: number) => {
      const current = callRef.current;
      if (!current || current.session.callId !== callId || current.phase === 'ended') return;
      releaseMedia();
      void dismissCallNotifications(callId);
      const measured = current.connectedAt ? Math.round((Date.now() - current.connectedAt) / 1000) : 0;
      update({
        ...current,
        phase: 'ended',
        endReason: reason,
        durationSeconds: durationSeconds ?? measured,
        localStreamURL: null,
        remoteStreamURL: null,
      });
      void dispatch(fetchCalls());
      if (clearTimer.current) clearTimeout(clearTimer.current);
      clearTimer.current = setTimeout(() => {
        update((latest) => (latest?.session.callId === callId ? null : latest));
      }, ENDED_SCREEN_MS);
    },
    [dispatch, releaseMedia, update],
  );

  // Backup for a lost "call ended" message: the missed-call push stops a call that is still ringing here.
  useEffect(
    () =>
      onMissedCallPush((callId) => {
        const current = callRef.current;
        if (current?.session.callId === callId && current.phase === 'incoming') finish(callId, 'cancelled');
      }),
    [finish],
  );

  const createEngine = useCallback(
    (callId: string, type: CallType): CallEngine => {
      const engine = new CallEngine(type, {
        onSignal: (signal) => getSocket().emit('call:signal', { callId, signal }),
        onLocalStream: (url) => patch(callId, { localStreamURL: url }),
        onRemoteStream: (url, hasVideo) => {
          const current = callRef.current;
          // They turned their camera on in a voice call: this becomes a video call here too, with my
          // own camera still off until I turn it on.
          if (hasVideo && current?.session.callId === callId && current.session.type === 'audio') {
            engine.setSpeaker(true);
            patch(callId, {
              remoteStreamURL: url,
              session: { ...current.session, type: 'video' },
              cameraOff: !engine.hasVideo(),
              speakerOn: true,
            });
            return;
          }
          patch(callId, { remoteStreamURL: url });
        },
        onQuality: (quality) => patch(callId, { quality }),
        onState: (state) => {
          if (state === 'connected') {
            const current = callRef.current;
            patch(callId, {
              phase: 'active',
              quality: 'good',
              reconnecting: false,
              connectedAt: current?.connectedAt ?? Date.now(),
            });
          } else if (state === 'reconnecting') {
            patch(callId, { quality: 'poor', reconnecting: true });
          } else if (state === 'failed') {
            getSocket().emit('call:end', { callId });
            finish(callId, 'failed');
          }
        },
      });
      engineRef.current = engine;
      return engine;
    },
    [finish, patch],
  );

  /**
   * Opens the microphone (and camera) for `callId`. If the call ends while that is happening, the
   * devices are released straight away and null is returned.
   */
  const startEngine = useCallback(
    async (callId: string, type: CallType): Promise<CallEngine | null> => {
      const iceServers = await api.getIceServers();
      if (!isLive(callId)) return null;
      const engine = createEngine(callId, type);
      await engine.start(iceServers);
      if (!isLive(callId)) {
        engine.close();
        if (engineRef.current === engine) engineRef.current = null;
        return null;
      }
      return engine;
    },
    [createEngine, isLive],
  );

  const ensurePermissions = useCallback(
    async (type: CallType): Promise<boolean> => {
      const microphone = await requestRecordingPermissionsAsync();
      if (!microphone.granted) {
        toast.show(t('calls.permission'), 'error');
        return false;
      }
      if (type === 'video') {
        const camera = await ImagePicker.requestCameraPermissionsAsync();
        if (!camera.granted) {
          toast.show(t('calls.permission'), 'error');
          return false;
        }
      }
      return true;
    },
    [t, toast],
  );

  const startCall = useCallback(
    async (peer: ConversationPeer, type: CallType) => {
      if (!userId || busy.current || (callRef.current && callRef.current.phase !== 'ended')) return;
      if (!callsSupported()) {
        toast.show(t('calls.needsBuild'), 'error');
        return;
      }
      busy.current = true;
      try {
        if (!(await ensurePermissions(type))) return;
      } finally {
        busy.current = false;
      }
      // Something else started (an incoming call) while the permission prompt was up.
      if (callRef.current && callRef.current.phase !== 'ended') return;
      if (clearTimer.current) clearTimeout(clearTimer.current);
      stopPlayback();

      const callId = randomUUID();
      const session: CallSession = {
        callId,
        type,
        status: 'ringing',
        callerId: userId,
        calleeId: peer._id,
        peer,
        startedAt: new Date().toISOString(),
      };
      update({
        session,
        direction: 'outgoing',
        phase: 'outgoing',
        endReason: null,
        muted: false,
        cameraOff: false,
        speakerOn: type === 'video',
        frontCamera: true,
        peerMuted: false,
        peerCameraOff: false,
        localStreamURL: null,
        remoteStreamURL: null,
        quality: 'good',
        captionsOn: false,
        peerCaptionsOn: false,
        captions: [],
        reconnecting: false,
        connectedAt: null,
        durationSeconds: 0,
      });
      router.push({ pathname: '/call/[id]', params: { id: callId } });

      try {
        if (!(await startEngine(callId, type))) return;
        const confirmed = await withAck<CallSession>((ack) =>
          getSocket().emit('call:initiate', { callId, calleeId: peer._id, type }, ack),
        );
        patch(callId, { session: confirmed });
      } catch (error) {
        const code = toApiError(error).code;
        finish(callId, code === 'CALL_BUSY' ? 'busy' : code === 'CALL_UNAVAILABLE' ? 'unavailable' : 'failed');
      }
    },
    [ensurePermissions, finish, patch, router, startEngine, t, toast, update, userId],
  );

  const answer = useCallback(async (callId: string, type: CallType) => {
    if (!callsSupported()) {
      toast.show(t('calls.needsBuild'), 'error');
      getSocket().emit('call:reject', { callId });
      finish(callId, 'rejected');
      return;
    }
    if (!(await ensurePermissions(type))) {
      getSocket().emit('call:reject', { callId });
      finish(callId, 'rejected');
      return;
    }
    // The caller may have hung up while the permission prompt was showing.
    if (!isLive(callId)) return;
    callAudio.stopRingtone();
    stopPlayback();
    void dismissCallNotifications(callId);
    patch(callId, { phase: 'connecting' });
    try {
      const engine = await startEngine(callId, type);
      if (!engine) return;
      await withAck<CallSession>((ack) => getSocket().emit('call:accept', { callId }, ack));
      const queued = queuedSignals.current;
      queuedSignals.current = [];
      for (const signal of queued) await engine.handleSignal(signal);
    } catch {
      getSocket().emit('call:end', { callId });
      finish(callId, 'failed');
    }
  }, [ensurePermissions, finish, isLive, patch, startEngine, t, toast]);

  const accept = useCallback(async () => {
    const current = callRef.current;
    if (!current || current.phase !== 'incoming' || busy.current) return;
    const { callId, type } = current.session;
    busy.current = true;
    try {
      await answer(callId, type);
    } finally {
      busy.current = false;
    }
  }, [answer]);

  const hangup = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase === 'ended') return;
    const { callId } = current.session;
    if (current.phase === 'outgoing') {
      getSocket().emit('call:cancel', { callId });
      finish(callId, 'cancelled');
    } else if (current.phase === 'incoming') {
      getSocket().emit('call:reject', { callId });
      finish(callId, 'rejected');
    } else {
      getSocket().emit('call:end', { callId });
      finish(callId, 'hangup');
    }
  }, [finish]);

  const sendMediaState = useCallback((next: LiveCall) => {
    getSocket().emit('call:media', {
      callId: next.session.callId,
      muted: next.muted,
      cameraOff: next.cameraOff,
    });
  }, []);

  const toggleMute = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase === 'ended') return;
    const next = { ...current, muted: !current.muted };
    engineRef.current?.setMuted(next.muted);
    update(next);
    sendMediaState(next);
  }, [sendMediaState, update]);

  /** Turns a voice call into a video call: my camera goes on and the other side starts seeing it. */
  const upgradeToVideo = useCallback(() => {
    const current = callRef.current;
    const engine = engineRef.current;
    if (!current || !engine || current.phase !== 'active') return;
    void engine
      .addVideo()
      .then(() => {
        const latest = callRef.current;
        if (!latest || latest.session.callId !== current.session.callId) return;
        const next: LiveCall = { ...latest, session: { ...latest.session, type: 'video' }, cameraOff: false, speakerOn: true };
        engine.setSpeaker(true);
        update(next);
        sendMediaState(next);
      })
      .catch(() => toast.show(t('calls.permission'), 'error'));
  }, [sendMediaState, t, toast, update]);

  const upgradeToVideoRef = useRef(upgradeToVideo);
  useEffect(() => {
    upgradeToVideoRef.current = upgradeToVideo;
  }, [upgradeToVideo]);

  /** Opens the phone's screen capture and tells the other person (only once the server allows it). */
  const beginScreenShare = useCallback(() => {
    const current = callRef.current;
    const engine = engineRef.current;
    if (!current || !engine || current.phase !== 'active') return;
    const callId = current.session.callId;
    const tell = (on: boolean) => getSocket().emit('call:screen', { callId, on });
    const stopped = () => {
      patch(callId, { sharingScreen: false });
      tell(false);
    };
    void engine
      .startScreenShare(stopped)
      .then(() => {
        if (!engine.isSharingScreen()) return;
        patch(callId, { sharingScreen: true });
        tell(true);
      })
      // Most often the person declined the phone's own "start recording?" prompt.
      .catch(() => toast.show(t('calls.screenShareFailed'), 'error'));
  }, [patch, t, toast]);

  const toggleScreenShare = useCallback(() => {
    // Checked before asking the host, so nobody is asked to approve a share that cannot start.
    if (screenShareBlockedOnSimulator) {
      toast.show(t('calls.screenShareSimulator'), 'error');
      return;
    }
    const current = callRef.current;
    const engine = engineRef.current;
    if (!current || !engine || current.phase !== 'active' || current.session.type !== 'video') return;
    const callId = current.session.callId;
    // The other person is told, so their phone shows my screen full size.
    const tell = (on: boolean) => getSocket().emit('call:screen', { callId, on });
    const stopped = () => {
      patch(callId, { sharingScreen: false });
      tell(false);
    };
    if (engine.isSharingScreen()) {
      void engine.stopScreenShare().then(stopped);
      return;
    }
    // The caller shares at once; the person called asks the caller first. One screen at a time.
    withAck<{ status: 'granted' | 'asked' }>((ack) => getSocket().emit('call:screenRequest', { callId }, ack))
      .then(({ status }) => {
        if (status === 'granted') beginScreenShare();
        else {
          patch(callId, { waitingFor: 'screen' });
          toast.show(t('calls.askedToShare', { name: current.session.peer.name }));
        }
      })
      .catch((error: unknown) => toast.showError(toApiError(error).code));
  }, [beginScreenShare, patch, t, toast]);

  const answerScreen = useCallback(
    (allow: boolean) => {
      const current = callRef.current;
      if (!current) return;
      patch(current.session.callId, { screenAsked: false });
      getSocket().emit('call:screenAnswer', { callId: current.session.callId, userId: current.session.peer._id, allow });
    },
    [patch],
  );

  const requestVideo = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase !== 'active' || current.session.type === 'video') return;
    const callId = current.session.callId;
    withAck<void>((ack) => getSocket().emit('call:videoRequest', { callId }, ack))
      .then(() => {
        patch(callId, { waitingFor: 'video' });
        toast.show(t('calls.askedForVideo', { name: current.session.peer.name }));
      })
      .catch((error: unknown) => toast.showError(toApiError(error).code));
  }, [patch, t, toast]);

  const answerVideo = useCallback(
    (allow: boolean) => {
      const current = callRef.current;
      if (!current) return;
      patch(current.session.callId, { videoAsked: false });
      getSocket().emit('call:videoAnswer', { callId: current.session.callId, allow });
    },
    [patch],
  );

  const toggleCamera = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase === 'ended' || current.session.type !== 'video') return;
    // A call that became video from their side: my camera isn't open yet, so open it.
    if (current.cameraOff && engineRef.current && !engineRef.current.hasVideo()) {
      upgradeToVideo();
      return;
    }
    const next = { ...current, cameraOff: !current.cameraOff };
    engineRef.current?.setCameraOff(next.cameraOff);
    update(next);
    sendMediaState(next);
  }, [sendMediaState, update, upgradeToVideo]);

  const switchCamera = useCallback(() => {
    const current = callRef.current;
    const engine = engineRef.current;
    if (!current || !engine || current.session.type !== 'video') return;
    void engine
      .switchCamera()
      .then((front) => patch(current.session.callId, { frontCamera: front }))
      .catch(() => undefined);
  }, [patch]);

  /** Starts sending my own speech, as text, to the other person (they asked for captions). */
  const startTranscribing = useCallback(
    async (callId: string) => {
      const track = engineRef.current?.audioTrack();
      if (!track || captionLink.current) return;
      const link = new CaptionLink({
        onText: (segmentId, text, final) => getSocket().emit('call:caption', { callId, segmentId, text, final }),
        onError: () => {
          if (captionLink.current === link) captionLink.current = null;
          link.close();
        },
      });
      captionLink.current = link;
      try {
        const token = await api.captionToken(callId);
        if (captionLink.current !== link || !isLive(callId)) {
          link.close();
          return;
        }
        await link.start(track, token);
      } catch {
        if (captionLink.current === link) captionLink.current = null;
        link.close();
      }
    },
    [isLive],
  );

  const toggleCaptions = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase !== 'active') return;
    const captionsOn = !current.captionsOn;
    update({ ...current, captionsOn, captions: captionsOn ? current.captions : [] });
    getSocket().emit('call:captions', { callId: current.session.callId, on: captionsOn });
    toast.show(t(captionsOn ? 'calls.captionsStarted' : 'calls.captionsStopped'));
  }, [t, toast, update]);

  const toggleSpeaker = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase === 'ended') return;
    const speakerOn = !current.speakerOn;
    engineRef.current?.setSpeaker(speakerOn);
    update({ ...current, speakerOn });
  }, [update]);

  useEffect(() => {
    if (!userId) {
      // Signed out mid-call: let the other person know instead of leaving them on a dead line.
      const current = callRef.current;
      if (current && current.phase !== 'ended') {
        const { callId } = current.session;
        const socket = getSocket();
        if (socket.connected) socket.emit(current.phase === 'outgoing' ? 'call:cancel' : current.phase === 'incoming' ? 'call:reject' : 'call:end', { callId });
      }
      releaseMedia();
      update(null);
      return undefined;
    }
    const socket = getSocket();

    const onIncoming = (session: CallSession) => {
      const current = callRef.current;
      if (current && current.phase !== 'ended') return;
      if (clearTimer.current) clearTimeout(clearTimer.current);
      queuedSignals.current = [];
      update({
        session,
        direction: 'incoming',
        phase: 'incoming',
        endReason: null,
        muted: false,
        cameraOff: false,
        speakerOn: session.type === 'video',
        frontCamera: true,
        peerMuted: false,
        peerCameraOff: false,
        localStreamURL: null,
        remoteStreamURL: null,
        quality: 'good',
        captionsOn: false,
        peerCaptionsOn: false,
        captions: [],
        reconnecting: false,
        connectedAt: null,
        durationSeconds: 0,
      });
      callAudio.startRingtone();
      // In the background, ring like the phone app: full screen over the lock screen.
      ringNatively(session);
      showOverLockScreen(true);
      router.push({ pathname: '/call/[id]', params: { id: session.callId } });
    };

    const onAccepted = ({ callId }: { callId: string }) => {
      const current = callRef.current;
      if (!current || current.session.callId !== callId) return;
      // Answered on another of my devices: stop ringing here and step aside.
      if (current.phase === 'incoming' && !busy.current) {
        releaseMedia();
        void dismissCallNotifications(callId);
        update(null);
        return;
      }
      if (current.phase !== 'outgoing') return;
      patch(callId, { phase: 'connecting' });
      engineRef.current?.createOffer().catch(() => {
        socket.emit('call:end', { callId });
        finish(callId, 'failed');
      });
    };

    const onSignal = ({ callId, signal }: { callId: string; signal: CallSignal }) => {
      const current = callRef.current;
      if (!current || current.session.callId !== callId) return;
      const engine = engineRef.current;
      if (!engine || current.phase === 'incoming') {
        queuedSignals.current.push(signal);
        return;
      }
      engine.handleSignal(signal).catch(() => undefined);
    };

    const onEnded = (payload: { callId: string; reason: CallEndReason; durationSeconds: number }) => {
      finish(payload.callId, payload.reason, payload.durationSeconds);
    };

    const onScreenAsk = (payload: { callId: string; userId: string }) => patch(payload.callId, { screenAsked: true });
    const onVideoAsk = (payload: { callId: string; userId: string }) => patch(payload.callId, { videoAsked: true });
    const onScreenAnswer = (payload: { callId: string; allow: boolean }) => {
      patch(payload.callId, { waitingFor: null });
      if (payload.allow) beginScreenShare();
      else toast.show(t('calls.shareDeclined'));
    };
    const onVideoAnswer = (payload: { callId: string; allow: boolean }) => {
      patch(payload.callId, { waitingFor: null });
      if (payload.allow) upgradeToVideoRef.current();
      else toast.show(t('calls.videoDeclined'));
    };
    const onScreen = (payload: { callId: string; userId: string; on: boolean }) => {
      if (payload.userId === userId) return;
      patch(payload.callId, { peerSharingScreen: payload.on });
    };
    const onMedia = (payload: { callId: string; userId: string; muted: boolean; cameraOff: boolean }) => {
      if (payload.userId === userId) return;
      patch(payload.callId, { peerMuted: payload.muted, peerCameraOff: payload.cameraOff });
    };

    // Back online after a drop: help a stalled call find its way again.
    const onConnect = () => {
      engineRef.current?.nudge();
      // Tell the server which call this app is really on, so a call that broke while we were
      // offline (or before the app restarted) is closed instead of leaving us "busy".
      const current = callRef.current;
      const mine = current && current.phase !== 'ended' && current.phase !== 'incoming' ? current.session.callId : null;
      socket.emit('call:sync', { callId: mine });
    };

    const onCaptionsWanted = (payload: { callId: string; userId: string; on: boolean }) => {
      const current = callRef.current;
      if (!current || current.session.callId !== payload.callId || payload.userId === userId) return;
      patch(payload.callId, { peerCaptionsOn: payload.on });
      if (payload.on) void startTranscribing(payload.callId);
      else stopTranscribing();
    };

    const onCaption = (caption: CallCaption) => {
      const current = callRef.current;
      if (!current || current.session.callId !== caption.callId || !current.captionsOn) return;
      const others = current.captions.filter((item) => item.segmentId !== caption.segmentId);
      // Keep the last few lines on screen.
      patch(caption.callId, { captions: [...others, caption].slice(-3) });
    };

    socket.on('connect', onConnect);
    socket.on('call:captions', onCaptionsWanted);
    socket.on('call:caption', onCaption);
    socket.on('call:incoming', onIncoming);
    socket.on('call:accepted', onAccepted);
    socket.on('call:signal', onSignal);
    socket.on('call:ended', onEnded);
    socket.on('call:media', onMedia);
    socket.on('call:screen', onScreen);
    socket.on('call:screenAsk', onScreenAsk);
    socket.on('call:videoAsk', onVideoAsk);
    socket.on('call:screenAnswer', onScreenAnswer);
    socket.on('call:videoAnswer', onVideoAnswer);
    return () => {
      socket.off('connect', onConnect);
      socket.off('call:captions', onCaptionsWanted);
      socket.off('call:caption', onCaption);
      socket.off('call:incoming', onIncoming);
      socket.off('call:accepted', onAccepted);
      socket.off('call:signal', onSignal);
      socket.off('call:ended', onEnded);
      socket.off('call:media', onMedia);
      socket.off('call:screen', onScreen);
      socket.off('call:screenAsk', onScreenAsk);
      socket.off('call:videoAsk', onVideoAsk);
      socket.off('call:screenAnswer', onScreenAnswer);
      socket.off('call:videoAnswer', onVideoAnswer);
    };
  }, [beginScreenShare, finish, patch, releaseMedia, router, startTranscribing, stopTranscribing, t, toast, update, userId]);

  useEffect(
    () => () => {
      if (clearTimer.current) clearTimeout(clearTimer.current);
      engineRef.current?.close();
    },
    [],
  );

  const value = useMemo<CallApi>(
    () => ({
      call,
      supported: callsSupported(),
      startCall,
      accept,
      hangup,
      toggleMute,
      toggleCamera,
      upgradeToVideo,
      requestVideo,
      answerVideo,
      toggleScreenShare,
      answerScreen,
      switchCamera,
      toggleSpeaker,
      toggleCaptions,
    }),
    [accept, call, hangup, startCall, switchCamera, toggleCamera, toggleMute, toggleSpeaker, toggleCaptions, upgradeToVideo, toggleScreenShare, requestVideo, answerVideo, answerScreen],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
}

export function useCall(): CallApi {
  const context = useContext(CallContext);
  if (!context) throw new Error('useCall must be used inside CallProvider');
  return context;
}

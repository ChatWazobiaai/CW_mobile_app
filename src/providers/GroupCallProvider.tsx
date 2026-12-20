import { requestRecordingPermissionsAsync } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from '@/hooks/useRouter';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { screenShareBlockedOnSimulator } from '@/services/screenShare';
import { useTranslation } from 'react-i18next';

import { errorMessage, type LocalErrorCode } from '@/i18n';
import { api, toApiError } from '@/services/api';
import { stopPlayback } from '@/services/audioPlayback';
import { GroupCallEngine, type PeerLinkState } from '@/services/groupCallEngine';
import { getSocket, withAck } from '@/services/socket';
import { callAudio, callsSupported } from '@/services/webrtc';
import { useAppSelector } from '@/store/hooks';
import type { CallType, ConversationPeer, GroupCallSession } from '@/types/shared';

import { useCall } from './CallProvider';
import { useToast } from './ToastProvider';

export interface GroupCallMember {
  peer: ConversationPeer;
  streamURL: string | null;
  hasVideo: boolean;
  muted: boolean;
  cameraOff: boolean;
  link: PeerLinkState;
}

export interface LiveGroupCall {
  session: GroupCallSession;
  phase: 'incoming' | 'joining' | 'active' | 'ended';
  /** Everyone else in the call, in the order they joined. */
  members: GroupCallMember[];
  localStreamURL: string | null;
  muted: boolean;
  cameraOff: boolean;
  speakerOn: boolean;
  frontCamera: boolean;
  /** I am sharing my screen with the call. */
  sharingScreen?: boolean;
  /** Who else in the call is sharing their screen now (it fills my call screen), or null. */
  screenSharer?: string | null;
  /** Someone asked me (the host) to share their screen: waiting for my Allow / Decline. */
  screenAskFrom?: string | null;
  /** I asked the host to share my screen and am waiting for the answer. */
  waitingForScreen?: boolean;
  joinedAt: number | null;
}

interface GroupCallApi {
  groupCall: LiveGroupCall | null;
  /** Running calls of my groups, by conversation id, so a chat can offer "Join". */
  running: Record<string, GroupCallSession | null>;
  start: (messagesArrayID: string, type: CallType, memberIds: string[]) => Promise<void>;
  join: (session: GroupCallSession) => Promise<void>;
  /** Rings people into the call I'm in. From a one-to-one call this turns it into a conference. */
  addPeople: (memberIds: string[]) => Promise<boolean>;
  decline: () => void;
  leave: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  switchCamera: () => void;
  toggleSpeaker: () => void;
  /** Starts or stops sharing my screen (Android, video calls). Anyone but the host asks the host first. */
  toggleScreenShare: () => void;
  /** The host answers someone's request to share their screen. */
  answerScreen: (allow: boolean) => void;
}

const GroupCallContext = createContext<GroupCallApi | null>(null);
const ENDED_SCREEN_MS = 1500;

const memberOf = (peer: ConversationPeer): GroupCallMember => ({
  peer,
  streamURL: null,
  hasVideo: false,
  muted: false,
  cameraOff: false,
  link: 'connecting',
});

/** Calls inside groups and teams: ringing, joining, and one connection to each other person. */
export function GroupCallProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { call: oneToOne, hangup: hangupOneToOne } = useCall();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);

  const [groupCall, setGroupCall] = useState<LiveGroupCall | null>(null);
  const [running, setRunning] = useState<Record<string, GroupCallSession | null>>({});
  const ref = useRef<LiveGroupCall | null>(null);
  const engine = useRef<GroupCallEngine | null>(null);
  const busy = useRef(false);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Offers that arrive before the microphone is open wait here instead of being lost.
  const pendingSignals = useRef<{ callId: string; from: string; signal: Parameters<GroupCallEngine['handleSignal']>[1] }[]>([]);
  const oneToOneRef = useRef(oneToOne);
  oneToOneRef.current = oneToOne;

  const update = useCallback((next: (current: LiveGroupCall | null) => LiveGroupCall | null) => {
    const value = next(ref.current);
    ref.current = value;
    setGroupCall(value);
  }, []);

  const patchMember = useCallback(
    (callId: string, peerId: string, changes: Partial<GroupCallMember>) =>
      update((current) =>
        current && current.session.callId === callId
          ? { ...current, members: current.members.map((member) => (member.peer._id === peerId ? { ...member, ...changes } : member)) }
          : current,
      ),
    [update],
  );

  const busyElsewhere = () => {
    const other = oneToOneRef.current;
    return other !== null && other.phase !== 'ended';
  };
  const inCall = () => ref.current !== null && ref.current.phase !== 'ended';

  const finish = useCallback(
    (callId: string) => {
      if (ref.current?.session.callId !== callId) return;
      engine.current?.close();
      engine.current = null;
      callAudio.stopRingtone();
      update((current) => (current ? { ...current, phase: 'ended', localStreamURL: null, members: [] } : current));
      if (clearTimer.current) clearTimeout(clearTimer.current);
      clearTimer.current = setTimeout(() => update((latest) => (latest?.session.callId === callId ? null : latest)), ENDED_SCREEN_MS);
    },
    [update],
  );

  const ensurePermissions = useCallback(
    async (type: CallType) => {
      const microphone = await requestRecordingPermissionsAsync();
      const camera = type === 'video' ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true };
      if (microphone.granted && camera.granted) return true;
      toast.show(t('calls.permission'), 'error');
      return false;
    },
    [t, toast],
  );

  /** Opens the microphone/camera and connects to everyone already in the call. */
  const connect = useCallback(
    async (session: GroupCallSession) => {
      const callId = session.callId;
      const created = new GroupCallEngine(session.type, {
        onSignal: (to, signal) => getSocket().emit('gcall:signal', { callId, to, signal }),
        onLocalStream: (url) => update((current) => (current?.session.callId === callId ? { ...current, localStreamURL: url } : current)),
        onPeerStream: (peerId, url, hasVideo) => patchMember(callId, peerId, { streamURL: url, hasVideo }),
        onPeerState: (peerId, link) => patchMember(callId, peerId, { link }),
      });
      engine.current = created;
      await created.start(await api.getIceServers());
      if (ref.current?.session.callId !== callId || ref.current.phase === 'ended') {
        created.close();
        return null;
      }
      const waiting = pendingSignals.current.filter((item) => item.callId === callId);
      pendingSignals.current = [];
      for (const item of waiting) await created.handleSignal(item.from, item.signal).catch(() => undefined);
      return created;
    },
    [patchMember, update],
  );

  const enter = useCallback(
    (session: GroupCallSession, phase: LiveGroupCall['phase']) => {
      if (clearTimer.current) clearTimeout(clearTimer.current);
      update(() => ({
        session,
        phase,
        members: session.participants.filter((peer) => peer._id !== userId).map(memberOf),
        localStreamURL: null,
        muted: false,
        cameraOff: false,
        speakerOn: true,
        frontCamera: true,
        joinedAt: null,
      }));
    },
    [update, userId],
  );

  /** Takes the server's view of the call, keeping streams already flowing. */
  const adopt = useCallback(
    (session: GroupCallSession) =>
      update((current) => {
        if (!current || current.session.callId !== session.callId) return current;
        const known = new Map(current.members.map((member) => [member.peer._id, member]));
        const members = session.participants.filter((peer) => peer._id !== userId).map((peer) => known.get(peer._id) ?? memberOf(peer));
        // People who joined between the server's answer and now stay listed.
        for (const member of current.members) if (!members.some((item) => item.peer._id === member.peer._id)) members.push(member);
        return { ...current, session, members };
      }),
    [update, userId],
  );

  const fail = useCallback(
    (callId: string, error: unknown) => {
      const code = toApiError(error).code as LocalErrorCode;
      toast.show(errorMessage(code), 'error');
      getSocket().emit('gcall:leave', { callId });
      finish(callId);
    },
    [finish, toast],
  );

  const start = useCallback(
    async (messagesArrayID: string, type: CallType, memberIds: string[]) => {
      if (!userId || busy.current || inCall() || busyElsewhere()) return;
      if (!callsSupported()) {
        toast.show(t('calls.needsBuild'), 'error');
        return;
      }
      busy.current = true;
      try {
        if (!(await ensurePermissions(type))) return;
        stopPlayback();
        const callId = randomUUID();
        const draft: GroupCallSession = {
          callId,
          messagesArrayID,
          groupName: '',
          type,
          hostId: userId,
          participants: [],
          ringingIds: memberIds,
          startedAt: new Date().toISOString(),
        };
        enter(draft, 'joining');
        router.push('/group-call');
        try {
          if (!(await connect(draft))) return;
          const confirmed = await withAck<GroupCallSession>((ack) =>
            getSocket().emit('gcall:start', { callId, groupId: messagesArrayID, type, memberIds }, ack),
          );
          // A call was already running in this group: the server put us in that one instead.
          if (confirmed.callId !== callId) {
            engine.current?.close();
            engine.current = null;
            enter(confirmed, 'joining');
            const joined = await connect(confirmed);
            if (!joined) return;
            for (const peer of confirmed.participants) if (peer._id !== userId) await joined.connectTo(peer._id);
          } else {
            adopt(confirmed);
          }
          update((current) => (current ? { ...current, phase: 'active', joinedAt: Date.now() } : current));
        } catch (error) {
          fail(callId, error);
        }
      } finally {
        busy.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adopt, connect, enter, ensurePermissions, fail, router, t, toast, update, userId],
  );

  const join = useCallback(
    async (session: GroupCallSession, moving = false) => {
      if (!userId || busy.current || (!moving && busyElsewhere())) return;
      if (inCall() && ref.current?.phase !== 'incoming') return;
      if (!callsSupported()) {
        toast.show(t('calls.needsBuild'), 'error');
        return;
      }
      busy.current = true;
      callAudio.stopRingtone();
      try {
        if (!(await ensurePermissions(session.type))) return;
        stopPlayback();
        enter(session, 'joining');
        // Moving from a one-to-one call: its screen hands over to the group screen itself.
        if (!moving) router.push('/group-call');
        try {
          const created = await connect(session);
          if (!created) return;
          const confirmed = await withAck<GroupCallSession>((ack) => getSocket().emit('gcall:join', { callId: session.callId }, ack));
          adopt(confirmed);
          // Whoever joins later makes the offers.
          for (const peer of confirmed.participants) if (peer._id !== userId) await created.connectTo(peer._id);
          update((current) => (current ? { ...current, phase: 'active', joinedAt: Date.now() } : current));
        } catch (error) {
          fail(session.callId, error);
        }
      } finally {
        busy.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adopt, connect, enter, ensurePermissions, fail, router, t, toast, update, userId],
  );

  const addPeople = useCallback(
    async (memberIds: string[]) => {
      if (!userId || busy.current || memberIds.length === 0) return false;
      const current = ref.current;
      // Already in a group call or conference: just ring them.
      if (current && current.phase === 'active') {
        try {
          const session = await withAck<GroupCallSession>((ack) => getSocket().emit('gcall:invite', { callId: current.session.callId, memberIds }, ack));
          adopt(session);
          return true;
        } catch (error) {
          toast.show(errorMessage(toApiError(error).code as LocalErrorCode), 'error');
          return false;
        }
      }
      const single = oneToOneRef.current;
      if (!single || single.phase !== 'active') return false;
      busy.current = true;
      const callId = randomUUID();
      try {
        const session = await withAck<GroupCallSession>((ack) =>
          getSocket().emit('gcall:conference', { callId, fromCallId: single.session.callId, type: single.session.type, memberIds }, ack),
        );
        // The conference is set up: leave the one-to-one call and connect to everyone in the new one.
        hangupOneToOne();
        stopPlayback();
        enter(session, 'joining');
        const created = await connect(session);
        if (!created) return false;
        update((latest) => (latest ? { ...latest, phase: 'active', joinedAt: Date.now() } : latest));
        return true;
      } catch (error) {
        if (ref.current?.session.callId === callId) fail(callId, error);
        else toast.show(errorMessage(toApiError(error).code as LocalErrorCode), 'error');
        return false;
      } finally {
        busy.current = false;
      }
    },
    [adopt, connect, enter, fail, hangupOneToOne, toast, update, userId],
  );

  const decline = useCallback(() => {
    const current = ref.current;
    if (!current || current.phase !== 'incoming') return;
    callAudio.stopRingtone();
    getSocket().emit('gcall:decline', { callId: current.session.callId });
    update(() => null);
  }, [update]);

  const leave = useCallback(() => {
    const current = ref.current;
    if (!current || current.phase === 'ended') return;
    if (current.phase === 'incoming') {
      decline();
      return;
    }
    getSocket().emit('gcall:leave', { callId: current.session.callId });
    finish(current.session.callId);
  }, [decline, finish]);

  const sendMedia = (next: LiveGroupCall) =>
    getSocket().emit('gcall:media', { callId: next.session.callId, muted: next.muted, cameraOff: next.cameraOff });

  const toggleMute = useCallback(() => {
    const current = ref.current;
    if (!current || current.phase === 'ended') return;
    const next = { ...current, muted: !current.muted };
    engine.current?.setMuted(next.muted);
    update(() => next);
    if (current.phase === 'active') sendMedia(next);
  }, [update]);

  const toggleCamera = useCallback(() => {
    const current = ref.current;
    if (!current || current.phase === 'ended' || current.session.type !== 'video') return;
    const next = { ...current, cameraOff: !current.cameraOff };
    engine.current?.setCameraOff(next.cameraOff);
    update(() => next);
    if (current.phase === 'active') sendMedia(next);
  }, [update]);

  const switchCamera = useCallback(() => {
    const created = engine.current;
    if (!created) return;
    void created.switchCamera().then((front) => update((current) => (current ? { ...current, frontCamera: front } : current)));
  }, [update]);

  /** Opens the phone's screen capture and tells everyone (only once the server allows it). */
  const beginScreenShare = useCallback(() => {
    const created = engine.current;
    if (!created || ref.current?.phase !== 'active') return;
    const callId = ref.current.session.callId;
    const mark = (on: boolean) => {
      update((current) => (current ? { ...current, sharingScreen: on } : current));
      // Everyone else is told, so their phones show my screen full size.
      getSocket().emit('gcall:screen', { callId, on });
    };
    void created
      .startScreenShare(() => mark(false))
      .then(() => {
        if (created.isSharingScreen()) mark(true);
      })
      .catch(() => toast.show(t('calls.screenShareFailed'), 'error'));
  }, [t, toast, update]);

  const toggleScreenShare = useCallback(() => {
    // Checked before asking the host, so nobody is asked to approve a share that cannot start.
    if (screenShareBlockedOnSimulator) {
      toast.show(t('calls.screenShareSimulator'), 'error');
      return;
    }
    const created = engine.current;
    const current = ref.current;
    if (!created || !current || current.phase !== 'active' || current.session.type !== 'video') return;
    const callId = current.session.callId;
    if (created.isSharingScreen()) {
      void created.stopScreenShare().then(() => {
        update((latest) => (latest ? { ...latest, sharingScreen: false } : latest));
        getSocket().emit('gcall:screen', { callId, on: false });
      });
      return;
    }
    // The host shares at once; anyone else asks the host first. One screen at a time.
    withAck<{ status: 'granted' | 'asked' }>((ack) => getSocket().emit('gcall:screenRequest', { callId }, ack))
      .then(({ status }) => {
        if (status === 'granted') beginScreenShare();
        else {
          update((latest) => (latest ? { ...latest, waitingForScreen: true } : latest));
          toast.show(t('calls.askedHostToShare'));
        }
      })
      .catch((error: unknown) => toast.showError(toApiError(error).code));
  }, [beginScreenShare, t, toast, update]);

  /** The host answers someone's request to share their screen. */
  const answerScreen = useCallback(
    (allow: boolean) => {
      const current = ref.current;
      const asker = current?.screenAskFrom;
      if (!current || !asker) return;
      update((latest) => (latest ? { ...latest, screenAskFrom: null } : latest));
      getSocket().emit('gcall:screenAnswer', { callId: current.session.callId, userId: asker, allow });
    },
    [update],
  );

  const toggleSpeaker = useCallback(() => {
    const current = ref.current;
    if (!current) return;
    engine.current?.setSpeaker(!current.speakerOn);
    update(() => ({ ...current, speakerOn: !current.speakerOn }));
  }, [update]);

  useEffect(() => {
    if (!userId) return;
    const socket = getSocket();

    const onIncoming = (session: GroupCallSession) => {
      if (inCall() || busyElsewhere()) return;
      enter(session, 'incoming');
      callAudio.startRingtone();
      router.push('/group-call');
    };
    const onStopRinging = ({ callId }: { callId: string }) => {
      if (ref.current?.session.callId === callId && ref.current.phase === 'incoming') {
        callAudio.stopRingtone();
        update(() => null);
      }
    };
    const onState = ({ messagesArrayID, session }: { messagesArrayID: string; session: GroupCallSession | null }) => {
      setRunning((current) => {
        // Null (not deleted) so a chat knows the call it saw earlier has ended.
        return { ...current, [messagesArrayID]: session };
      });
      // The call ended while it was still ringing here.
      if (!session && ref.current?.session.messagesArrayID === messagesArrayID && ref.current.phase === 'incoming') {
        callAudio.stopRingtone();
        update(() => null);
      }
    };
    const onJoined = ({ callId, peer }: { callId: string; peer: ConversationPeer }) =>
      update((current) =>
        current && current.session.callId === callId && !current.members.some((member) => member.peer._id === peer._id)
          ? { ...current, members: [...current.members, memberOf(peer)] }
          : current,
      );
    const onLeft = ({ callId, userId: gone }: { callId: string; userId: string }) => {
      if (ref.current?.session.callId !== callId) return;
      engine.current?.drop(gone);
      update((current) => (current ? { ...current, members: current.members.filter((member) => member.peer._id !== gone) } : current));
    };
    const onSignal = ({ callId, from, signal }: { callId: string; from: string; signal: Parameters<GroupCallEngine['handleSignal']>[1] }) => {
      if (ref.current?.session.callId !== callId) return;
      if (!engine.current) {
        pendingSignals.current.push({ callId, from, signal });
        return;
      }
      void engine.current.handleSignal(from, signal).catch(() => undefined);
    };
    // The person I'm talking to added others: move across without ringing.
    const onUpgrade = ({ fromCallId, session }: { fromCallId: string; session: GroupCallSession }) => {
      const single = oneToOneRef.current;
      if (!single || single.session.callId !== fromCallId || single.phase === 'ended') return;
      hangupOneToOne();
      void join(session, true);
    };
    const onScreenAsk = ({ callId, userId: who }: { callId: string; userId: string }) =>
      update((current) => (current && current.session.callId === callId ? { ...current, screenAskFrom: who } : current));
    const onScreenAnswer = ({ callId, allow }: { callId: string; allow: boolean }) => {
      update((current) => (current && current.session.callId === callId ? { ...current, waitingForScreen: false } : current));
      if (allow) beginScreenShare();
      else toast.show(t('calls.shareDeclined'));
    };
    const onScreen = ({ callId, userId: who, on }: { callId: string; userId: string; on: boolean }) =>
      update((current) =>
        current && current.session.callId === callId
          ? { ...current, screenSharer: on ? who : current.screenSharer === who ? null : current.screenSharer }
          : current,
      );
    const onMedia = ({ callId, userId: who, muted, cameraOff }: { callId: string; userId: string; muted: boolean; cameraOff: boolean }) =>
      patchMember(callId, who, { muted, cameraOff });
    const onConnect = () => {
      engine.current?.nudge();
      // Rejoin the room after a reconnect so the server keeps our place.
      const current = ref.current;
      if (current && current.phase === 'active') {
        getSocket().emit('gcall:join', { callId: current.session.callId }, (response) => {
          if (!response.ok) finish(current.session.callId);
        });
      }
    };

    socket.on('gcall:incoming', onIncoming);
    socket.on('gcall:stopRinging', onStopRinging);
    socket.on('gcall:state', onState);
    socket.on('gcall:joined', onJoined);
    socket.on('gcall:left', onLeft);
    socket.on('gcall:signal', onSignal);
    socket.on('gcall:media', onMedia);
    socket.on('gcall:screen', onScreen);
    socket.on('gcall:screenAsk', onScreenAsk);
    socket.on('gcall:screenAnswer', onScreenAnswer);
    socket.on('gcall:upgrade', onUpgrade);
    socket.on('connect', onConnect);
    return () => {
      socket.off('gcall:incoming', onIncoming);
      socket.off('gcall:stopRinging', onStopRinging);
      socket.off('gcall:state', onState);
      socket.off('gcall:joined', onJoined);
      socket.off('gcall:left', onLeft);
      socket.off('gcall:signal', onSignal);
      socket.off('gcall:media', onMedia);
      socket.off('gcall:screen', onScreen);
      socket.off('gcall:screenAsk', onScreenAsk);
      socket.off('gcall:screenAnswer', onScreenAnswer);
      socket.off('gcall:upgrade', onUpgrade);
      socket.off('connect', onConnect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beginScreenShare, enter, finish, hangupOneToOne, join, patchMember, router, t, toast, update, userId]);

  // Signing out ends any call.
  useEffect(() => {
    if (userId) return;
    engine.current?.close();
    engine.current = null;
    callAudio.stopRingtone();
    update(() => null);
    setRunning({});
  }, [update, userId]);

  const value = useMemo(
    () => ({ groupCall, running, start, join, addPeople, decline, leave, toggleMute, toggleCamera, switchCamera, toggleSpeaker, toggleScreenShare, answerScreen }),
    [addPeople, decline, groupCall, join, leave, running, start, switchCamera, toggleCamera, toggleMute, toggleSpeaker, toggleScreenShare, answerScreen],
  );
  return <GroupCallContext.Provider value={value}>{children}</GroupCallContext.Provider>;
}

export function useGroupCall(): GroupCallApi {
  const context = useContext(GroupCallContext);
  if (!context) throw new Error('useGroupCall must be used inside GroupCallProvider');
  return context;
}

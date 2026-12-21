import { CallMenu, type CallMenuItem } from '@/components/call/CallMenu';
import { CallPrompt } from '@/components/call/CallPrompt';
import { CallReactionLayer } from '@/components/call/CallReactions';
import { screenShareSupported } from '@/services/screenShare';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import {
  Captions,
  CaptionsOff,
  Lock,
  Mic,
  MicOff,
  MonitorUp,
  Phone,
  PhoneOff,
  ScreenShare,
  ScreenShareOff,
  Signal,
  SignalLow,
  SignalMedium,
  SwitchCamera,
  UserPlus,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, BackHandler, Image, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { FloatingMenu, type FloatingItem } from '@/components/chat/FloatingMenu';
import { Avatar, BoldText, MediumText, RegularText } from '@/components/ui';
import { useCall, type LiveCall } from '@/providers/CallProvider';
import { useGroupCall } from '@/providers/GroupCallProvider';
import { useToast } from '@/providers/ToastProvider';
import { getWebRTC } from '@/services/webrtc';
import { useAppSelector } from '@/store/hooks';
import { colors, radius } from '@/theme';
import { formatDuration } from '@/utils/time';

const background = require('../../assets/images/calls/callsbg.png');

/** Ending or declining a call is red everywhere, so it reads at a glance. */
const END_RED = '#E5383B';

function RoundButton({
  label,
  onPress,
  children,
  active = false,
  danger = false,
  disabled = false,
  large = false,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  large?: boolean;
}) {
  const size = large ? 68 : 54;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: danger ? END_RED : active ? colors.pureWhite : colors.cardStrong,
          opacity: disabled ? 0.35 : pressed ? 0.75 : 1,
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

function useElapsed(call: LiveCall | null): number {
  const [now, setNow] = useState(Date.now());
  const running = call?.phase === 'active' && call.connectedAt !== null;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  if (!call) return 0;
  if (call.phase === 'ended') return call.durationSeconds * 1000;
  return call.connectedAt ? Math.max(0, now - call.connectedAt) : 0;
}

/** How long a call screen opened from a notification waits for its call to arrive. */
const CALL_ARRIVAL_WAIT_MS = 15_000;

export default function CallScreen() {
  useKeepAwake();
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id: string; action?: string }>();
  const { call, accept, hangup, toggleMute, toggleCamera, requestVideo, answerVideo, toggleScreenShare, answerScreen, switchCamera, toggleSpeaker, toggleCaptions } = useCall();
  const current = call && call.session.callId === params.id ? call : null;
  const elapsed = useElapsed(current);
  const floatingSize = useAppSelector((state) => state.preferences.floatingButtonSize);
  const [seenSharing, setSeenSharing] = useState(false);
  const [callInstead, setCallInstead] = useState(false);
  const [area, setArea] = useState({ width: 0, height: 0 });

  // Someone was added: this call became a conference, so hand over to the group screen.
  const { groupCall } = useGroupCall();
  const movedToGroup = groupCall !== null && groupCall.phase !== 'ended' && (!current || current.phase === 'ended');
  useEffect(() => {
    if (movedToGroup) router.replace('/group-call');
  }, [movedToGroup, router]);

  // Leave once the call is gone. Opened from a ringing-call notification, the app may only learn
  // about the call a moment later, once it reconnects: wait for it rather than closing at once.
  const [seenCall, setSeenCall] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (current) setSeenCall(true);
  }, [current]);
  useEffect(() => {
    if (current || seenCall) return;
    const timer = setTimeout(() => setGaveUp(true), CALL_ARRIVAL_WAIT_MS);
    return () => clearTimeout(timer);
  }, [current, seenCall]);
  useEffect(() => {
    if (current || movedToGroup) return;
    if (!seenCall && !gaveUp) return;
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }, [current, gaveUp, movedToGroup, router, seenCall]);

  // Answer or Decline pressed on the Android call notification.
  const handledAction = useRef(false);
  useEffect(() => {
    if (!current || current.phase !== 'incoming' || handledAction.current) return;
    if (params.action === 'answer') {
      handledAction.current = true;
      void accept();
    } else if (params.action === 'decline') {
      handledAction.current = true;
      hangup();
    }
  }, [accept, current, hangup, params.action]);

  // The hardware back button must not leave a live call behind.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, []);

  if (!current) {
    return (
      <View style={[styles.root, styles.waiting]}>
        <ActivityIndicator color={colors.white} />
        <RegularText fontSize={14} color={colors.gray}>
          {t('calls.connecting')}
        </RegularText>
      </View>
    );
  }

  const { session, phase } = current;
  const video = session.type === 'video';
  const RTCView = getWebRTC()?.RTCView ?? null;
  const showRemoteVideo = video && phase === 'active' && current.remoteStreamURL && !current.peerCameraOff && RTCView !== null;
  const showLocalVideo = video && current.localStreamURL && !current.cameraOff && RTCView !== null && phase !== 'ended';
  // They are sharing their screen: it fills my screen until I go back to the call (and again each time they start).
  const peerSharing = Boolean(phase === 'active' && current.peerSharingScreen && current.remoteStreamURL && RTCView !== null);
  if (seenSharing !== peerSharing) {
    setSeenSharing(peerSharing);
    setCallInstead(false);
  }
  const screenMode = peerSharing && !callInstead;

  const status = (() => {
    switch (phase) {
      case 'outgoing':
        return session.status === 'ringing' ? t('calls.ringing') : t('calls.calling');
      case 'incoming':
        return t(video ? 'calls.incomingVideo' : 'calls.incomingVoice');
      case 'connecting':
        return t('calls.connecting');
      case 'active':
        if (current.reconnecting) return t('calls.reconnecting');
        return t(video ? 'calls.ongoingVideo' : 'calls.ongoingVoice');
      case 'ended':
        switch (current.endReason) {
          case 'busy':
            return t('calls.busy');
          case 'rejected':
            return t('calls.rejected');
          case 'missed':
            return t(current.direction === 'incoming' ? 'calls.missedCall' : 'calls.noAnswer');
          case 'cancelled':
            return t('calls.cancelled');
          case 'disconnected':
            return t('calls.disconnected');
          case 'failed':
            return t('calls.failed');
          case 'unavailable':
            return t('errors.CALL_UNAVAILABLE');
          default:
            return t('calls.ended');
        }
    }
  })();

  const QualityIcon = current.quality === 'good' ? Signal : current.quality === 'fair' ? SignalMedium : SignalLow;
  const qualityColor =
    current.quality === 'good' ? colors.white : current.quality === 'fair' ? colors.grayLight : colors.gray;
  const live = phase === 'connecting' || phase === 'active';
  const overVideo = Boolean(showRemoteVideo);

  // The call controls live on the floating button, as in the chat: always four of them.
  // Switching camera and adding people sit at the top right instead.
  // On video calls the middle button itself turns my camera off and on; its old spot flips the camera.
  type CallAction = 'speaker' | 'flip' | 'mute' | 'toVideo' | 'end' | 'accept';
  const callItems: FloatingItem<CallAction>[] = [
    { action: 'speaker', icon: current.speakerOn ? Volume2 : VolumeX, active: current.speakerOn },
    video ? { action: 'flip', icon: SwitchCamera } : { action: 'toVideo', icon: Video },
    { action: 'mute', icon: current.muted ? MicOff : Mic, active: current.muted },
    { action: 'end', icon: PhoneOff, tone: 'danger' },
  ];
  const canFlip = video && !current.cameraOff && phase !== 'ended';
  const canAdd = phase === 'active';
  const menuItems: CallMenuItem[] = [
    // Screens are shared on video calls only.
    ...(screenShareSupported && phase === 'active' && video
      ? [{ key: 'share', label: t(current.sharingScreen ? 'calls.stopSharing' : 'calls.shareScreen'), Icon: current.sharingScreen ? ScreenShareOff : ScreenShare, on: Boolean(current.sharingScreen), onPress: toggleScreenShare }]
      : []),
    ...(canFlip ? [{ key: 'flip', label: t('calls.switchCamera'), Icon: SwitchCamera, onPress: switchCamera }] : []),
    ...(canAdd ? [{ key: 'add', label: t('calls.addPeople'), Icon: UserPlus, onPress: () => router.push('/calls/add') }] : []),
    { key: 'lock', label: t('calls.encryptedTitle'), hint: t('calls.encrypted'), Icon: Lock, onPress: () => toast.show(t('calls.encrypted')) },
  ];
  const callLabels = {
    speaker: t('calls.speaker'),
    flip: t('calls.switchCamera'),
    toVideo: t('calls.upgradeToVideo'),
    mute: t(current.muted ? 'calls.unmute' : 'calls.mute'),
    end: t(phase === 'incoming' ? 'calls.decline' : 'calls.end'),
    accept: t('calls.accept'),
    open: t('chat.openMenu'),
    close: t('chat.closeMenu'),
  };
  const onCallAction = (action: CallAction) => {
    if (action === 'speaker') toggleSpeaker();
    else if (action === 'flip') {
      if (current.cameraOff) toast.show(t('calls.cameraOffFlip'));
      else switchCamera();
    }
    else if (action === 'toVideo') {
      // The other person is asked first; their yes turns my camera on.
      if (phase === 'active') requestVideo();
      else toast.show(t('calls.videoAfterAnswer'));
    }
    else if (action === 'mute') toggleMute();
    else if (action === 'accept') void accept();
    else hangup();
  };

  return (
    <View style={styles.root} onLayout={(event) => setArea({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
      <StatusBar style="light" />
      {showRemoteVideo && RTCView !== null && current.remoteStreamURL ? (
        <RTCView streamURL={current.remoteStreamURL} objectFit="cover" style={StyleSheet.absoluteFill} zOrder={0} />
      ) : (
        <Image source={background} resizeMode="cover" style={styles.backdrop} />
      )}

      <SafeAreaView style={styles.safe}>
        <View style={styles.top}>
          <View style={styles.pill}>
            <View style={[styles.liveDot, { backgroundColor: phase === 'ended' ? colors.gray : colors.primary }]} />
            <MediumText fontSize={14} numberOfLines={1} style={styles.pillText}>
              {status}
            </MediumText>
          </View>
          {phase !== 'ended' && phase !== 'incoming' ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('calls.end')} onPress={hangup} style={styles.end}>
              <PhoneOff size={18} color={colors.pureWhite} />
            </Pressable>
          ) : null}
          {/* Everything else (react, share screen, flip camera, add people) is behind one menu. */}
          {phase !== 'ended' ? <CallMenu callId={phase === 'active' ? session.callId : null} group={false} items={menuItems} /> : null}
        </View>
        {peerSharing && !screenMode ? (
          <Pressable accessibilityRole="button" onPress={() => setCallInstead(false)} style={styles.sharingNotice}>
            <MonitorUp size={14} color={colors.white} />
            <MediumText fontSize={13}>{t('calls.viewScreen')}</MediumText>
          </Pressable>
        ) : null}
        {current.sharingScreen ? (
          <View style={styles.sharingNotice}>
            <ScreenShare size={14} color={colors.white} />
            <MediumText fontSize={13}>{t('calls.sharingScreen')}</MediumText>
          </View>
        ) : null}
        {phase === 'active' ? <CallReactionLayer callId={session.callId} group={false} /> : null}

        {overVideo ? (
          <View style={styles.flex} />
        ) : (
          <View style={styles.center}>
            <Avatar uri={session.peer.profilePictureUrl} name={session.peer.name} size={132} />
            <BoldText fontSize={28} center numberOfLines={1}>
              {session.peer.name}
            </BoldText>
            <RegularText fontSize={15} color={colors.gray} center>
              {current.reconnecting ? status : phase === 'active' || (phase === 'ended' && elapsed > 0) ? formatDuration(elapsed) : status}
            </RegularText>
            {current.peerMuted && live ? (
              <View style={styles.notice}>
                <MicOff size={14} color={colors.white} />
                <MediumText fontSize={13}>{t('calls.peerMuted', { name: session.peer.name })}</MediumText>
              </View>
            ) : null}
            {video && current.peerCameraOff && phase === 'active' ? (
              <View style={styles.notice}>
                <VideoOff size={14} color={colors.white} />
                <MediumText fontSize={13}>{t('calls.peerCameraOff', { name: session.peer.name })}</MediumText>
              </View>
            ) : null}
          </View>
        )}

        {showLocalVideo && RTCView !== null && current.localStreamURL ? (
          <View style={styles.pip}>
            <RTCView
              streamURL={current.localStreamURL}
              objectFit="cover"
              mirror={current.frontCamera}
              zOrder={1}
              style={styles.pipVideo}
            />
          </View>
        ) : null}

        <View style={styles.bottom}>
          {overVideo ? (
            <View style={styles.card}>
              <Avatar uri={session.peer.profilePictureUrl} name={session.peer.name} size={40} />
              <BoldText fontSize={16} numberOfLines={1} style={styles.cardName}>
                {session.peer.name}
              </BoldText>
              <MediumText fontSize={15}>{formatDuration(elapsed)}</MediumText>
            </View>
          ) : null}

          {phase === 'active' && current.captionsOn ? (
            <View style={styles.captions} accessibilityLiveRegion="polite">
              {current.captions.length === 0 ? (
                <RegularText fontSize={15} color={colors.gray}>
                  {t('calls.captionsWaiting', { name: session.peer.name })}
                </RegularText>
              ) : (
                current.captions.map((caption) => (
                  <RegularText key={caption.segmentId} fontSize={17} color={caption.final ? colors.white : colors.gray}>
                    {caption.text}
                  </RegularText>
                ))
              )}
            </View>
          ) : null}

          {phase === 'active' && current.peerCaptionsOn ? (
            <View style={[styles.notice, styles.noticeCenter]}>
              <Captions size={14} color={colors.white} />
              <MediumText fontSize={13}>{t('calls.peerReadsCaptions', { name: session.peer.name })}</MediumText>
            </View>
          ) : null}

          {phase === 'active' ? (
            <View style={styles.quality}>
              <QualityIcon size={16} color={qualityColor} />
              <MediumText fontSize={13} color={qualityColor}>
                {t(`calls.${current.quality}Connection`)}
              </MediumText>
              <Pressable
                accessibilityRole="switch"
                accessibilityState={{ checked: current.captionsOn }}
                accessibilityLabel={t('calls.captions')}
                onPress={toggleCaptions}
                style={[styles.captionToggle, current.captionsOn ? styles.captionToggleOn : null]}
              >
                {current.captionsOn ? <Captions size={16} color={colors.black} /> : <CaptionsOff size={16} color={colors.white} />}
                <MediumText fontSize={13} color={current.captionsOn ? colors.black : colors.white}>
                  {t('calls.captions')}
                </MediumText>
              </Pressable>
            </View>
          ) : null}

          {phase === 'incoming' ? (
            <View style={styles.incoming}>
              <View style={styles.choice}>
                <RoundButton label={t('calls.decline')} onPress={hangup} large active>
                  <PhoneOff size={26} color={colors.black} />
                </RoundButton>
                <MediumText fontSize={13}>{t('calls.decline')}</MediumText>
              </View>
              <View style={styles.choice}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('calls.accept')}
                  onPress={() => void accept()}
                  style={[styles.round, styles.accept]}
                >
                  {video ? <Video size={26} color={colors.black} /> : <Phone size={26} color={colors.black} />}
                </Pressable>
                <MediumText fontSize={13}>{t('calls.accept')}</MediumText>
              </View>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
      {phase === 'active' && current.videoAsked ? (
        <CallPrompt text={t('calls.videoAskPrompt', { name: session.peer.name })} Icon={Video} onAnswer={answerVideo} />
      ) : phase === 'active' && current.screenAsked ? (
        <CallPrompt text={t('calls.screenAskPrompt', { name: session.peer.name })} Icon={ScreenShare} onAnswer={answerScreen} />
      ) : null}
      {screenMode && RTCView !== null && current.remoteStreamURL ? (
        <View style={styles.screenView}>
          <RTCView streamURL={current.remoteStreamURL} objectFit="contain" style={StyleSheet.absoluteFill} zOrder={2} />
          <SafeAreaView style={styles.screenBars}>
            <View style={styles.screenTop}>
              <View style={styles.screenLabel}>
                <MonitorUp size={14} color={colors.white} />
                <MediumText fontSize={13} numberOfLines={1} style={styles.flexShrink}>
                  {t('calls.peerSharing', { name: session.peer.name })}
                </MediumText>
              </View>
              <Pressable accessibilityRole="button" onPress={() => setCallInstead(true)} style={styles.backToCall}>
                <Phone size={16} color={colors.black} />
                <MediumText fontSize={14} color={colors.black}>
                  {t('calls.backToCall')}
                </MediumText>
              </Pressable>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('calls.end')} onPress={hangup} style={styles.screenEnd}>
              <PhoneOff size={22} color={colors.pureWhite} />
            </Pressable>
          </SafeAreaView>
        </View>
      ) : null}
      {/* An incoming call shows only Answer and Decline; the floating controls come once it is answered. */}
      {phase !== 'incoming' && phase !== 'ended' && area.height > 0 ? (
        <FloatingMenu
          size={floatingSize}
          icon={video ? (current.cameraOff ? VideoOff : Video) : Phone}
          onCenterTap={video ? toggleCamera : undefined}
          centerLabel={t(current.cameraOff ? 'calls.cameraOn' : 'calls.cameraOff')}
          items={callItems}
          labels={callLabels}
          onAction={onCallAction}
          keepOpen={(action) => action !== 'end'}
          bounds={area}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  waiting: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' },
  root: { flex: 1, backgroundColor: colors.black },
  flex: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  toolOn: { backgroundColor: colors.pureWhite },
  screenView: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.black, zIndex: 20 },
  screenBars: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 24 },
  screenTop: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', paddingTop: 8 },
  screenLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 38, borderRadius: radius.pill, backgroundColor: '#000000CC' },
  backToCall: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 38, borderRadius: radius.pill, backgroundColor: colors.pureWhite },
  screenEnd: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#E5383B', alignItems: 'center', justifyContent: 'center' },
  flexShrink: { flexShrink: 1 },
  sharingNotice: { position: 'absolute', left: 16, top: 66, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: radius.pill, backgroundColor: '#000000CC', zIndex: 2 },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: '#000000CC',
  },
  pillText: { flexShrink: 1 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  end: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: END_RED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lock: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#000000CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 6,
  },
  pip: {
    position: 'absolute',
    right: 16,
    bottom: 230,
    width: 112,
    height: 158,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.pureWhite,
    backgroundColor: colors.surface,
  },
  pipVideo: { flex: 1 },
  bottom: { gap: 14, paddingBottom: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#000000CC',
    borderRadius: radius.xl,
    padding: 12,
  },
  cardName: { flex: 1 },
  quality: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  captionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#FFFFFF40',
    backgroundColor: '#000000CC',
  },
  captionToggleOn: { backgroundColor: colors.pureWhite, borderColor: colors.pureWhite },
  captions: { backgroundColor: '#000000CC', borderRadius: radius.xl, padding: 14, gap: 6 },
  noticeCenter: { alignSelf: 'center', marginTop: 0 },
  round: { alignItems: 'center', justifyContent: 'center' },
  incoming: { flexDirection: 'row', justifyContent: 'space-around', paddingBottom: 12 },
  choice: { alignItems: 'center', gap: 8 },
  accept: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.primary },
});

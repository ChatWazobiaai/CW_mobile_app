import { BlurView } from 'expo-blur';
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from '@/hooks/useRouter';
import { Mic, MicOff, Phone, PhoneOff, SwitchCamera, UserPlus, Users, Video, VideoOff, Volume2, VolumeX } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, BoldText, MediumText, RegularText } from '@/components/ui';
import { useGroupCall, type GroupCallMember } from '@/providers/GroupCallProvider';
import { getWebRTC } from '@/services/webrtc';
import { useAppSelector } from '@/store/hooks';
import { colors, radius } from '@/theme';
import { formatDuration } from '@/utils/time';

function RoundButton({
  label,
  onPress,
  children,
  active = false,
  danger = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        danger || active ? { backgroundColor: colors.pureWhite } : styles.roundGlass,
        { opacity: disabled ? 0.35 : pressed ? 0.75 : 1 },
      ]}
    >
      {danger || active ? null : <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />}
      {children}
    </Pressable>
  );
}

interface TileProps {
  name: string;
  photo: string | null;
  streamURL: string | null;
  showVideo: boolean;
  muted: boolean;
  status: string | null;
  mirror?: boolean;
  width: number;
  height: number;
}

function Tile({ name, photo, streamURL, showVideo, muted, status, mirror, width, height }: TileProps) {
  const RTCView = getWebRTC()?.RTCView ?? null;
  return (
    <View style={[styles.tile, { width, height }]}>
      {showVideo && streamURL && RTCView ? (
        <RTCView streamURL={streamURL} objectFit="cover" mirror={mirror} style={StyleSheet.absoluteFill} zOrder={0} />
      ) : (
        <View style={styles.tileCenter}>
          <Avatar uri={photo} name={name} size={Math.min(84, Math.round(width / 2.4))} />
        </View>
      )}
      <View style={styles.tileLabel}>
        {muted ? <MicOff size={13} color={colors.white} /> : null}
        <MediumText fontSize={13} numberOfLines={1} style={styles.flexShrink}>
          {name}
        </MediumText>
      </View>
      {status ? (
        <View style={styles.tileStatus}>
          <MediumText fontSize={12}>{status}</MediumText>
        </View>
      ) : null}
    </View>
  );
}

/** The screen for a call inside a group or team. */
export default function GroupCallScreen() {
  useKeepAwake();
  const { t } = useTranslation();
  const router = useRouter();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const me = useAppSelector((state) => state.user.user);
  const { groupCall, join, decline, leave, toggleMute, toggleCamera, switchCamera, toggleSpeaker } = useGroupCall();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Back is "leave" only by the red button, so a stray swipe never drops the call.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!groupCall && router.canGoBack()) router.back();
  }, [groupCall, router]);

  if (!groupCall) return <View style={styles.root} />;

  const { session, phase } = groupCall;
  const video = session.type === 'video';
  const host = session.participants.find((peer) => peer._id === session.hostId);
  const linkStatus = (member: GroupCallMember) =>
    member.link === 'connected' ? null : member.link === 'failed' ? t('groupCalls.lost') : member.link === 'reconnecting' ? t('calls.reconnecting') : t('calls.connecting');

  const tiles = [
    {
      key: 'me',
      name: t('common.you'),
      photo: me?.profilePictureUrl ?? null,
      streamURL: groupCall.localStreamURL,
      showVideo: video && !groupCall.cameraOff,
      muted: groupCall.muted,
      status: null,
      mirror: groupCall.frontCamera,
    },
    ...groupCall.members.map((member) => ({
      key: member.peer._id,
      name: member.peer.name,
      photo: member.peer.profilePictureUrl,
      streamURL: member.streamURL,
      showVideo: video && member.hasVideo && !member.cameraOff,
      muted: member.muted,
      status: linkStatus(member),
      mirror: false,
    })),
  ];
  const columns = tiles.length <= 2 ? 1 : 2;
  const gap = 8;
  const tileWidth = Math.floor((screenWidth - 24 - gap * (columns - 1)) / columns);
  const rows = Math.ceil(tiles.length / columns);
  const available = screenHeight - 300;
  const tileHeight = Math.max(150, Math.min(Math.floor((available - gap * (rows - 1)) / rows), Math.round(tileWidth * 1.3)));
  const ringing = session.ringingIds.length;
  const elapsed = groupCall.joinedAt ? formatDuration(Math.max(0, Math.round((now - groupCall.joinedAt) / 1000))) : null;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.flex}>
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Users size={18} color={colors.black} />
          </View>
          <View style={styles.flex}>
            <BoldText fontSize={18} numberOfLines={1}>
              {session.groupName || t('groupCalls.title')}
            </BoldText>
            <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
              {phase === 'incoming'
                ? t(video ? 'groupCalls.incomingVideo' : 'groupCalls.incomingAudio', { name: host?.name ?? '' })
                : phase === 'ended'
                  ? t('groupCalls.ended')
                  : phase === 'joining'
                    ? t('calls.connecting')
                    : [elapsed, t('groups.members', { count: groupCall.members.length + 1 }), ringing > 0 ? t('groupCalls.ringing', { count: ringing }) : null]
                        .filter(Boolean)
                        .join(' · ')}
            </RegularText>
          </View>
        </View>

        {phase === 'incoming' ? (
          <View style={styles.incomingBody}>
            <View style={styles.faces}>
              {session.participants.slice(0, 4).map((peer) => (
                <Avatar key={peer._id} uri={peer.profilePictureUrl} name={peer.name} size={72} />
              ))}
            </View>
            <RegularText fontSize={15} color={colors.gray} center>
              {t('groupCalls.inCall', { count: session.participants.length })}
            </RegularText>
          </View>
        ) : (
          <ScrollView contentContainerStyle={[styles.grid, { gap }]} showsVerticalScrollIndicator={false}>
            {tiles.map(({ key, ...tile }) => (
              <Tile key={key} {...tile} width={tileWidth} height={tileHeight} />
            ))}
          </ScrollView>
        )}

        {phase === 'incoming' ? (
          <View style={styles.incoming}>
            <View style={styles.choice}>
              <Pressable accessibilityRole="button" accessibilityLabel={t('calls.decline')} onPress={decline} style={[styles.big, styles.declineBtn]}>
                <PhoneOff size={26} color={colors.black} />
              </Pressable>
              <MediumText fontSize={13}>{t('calls.decline')}</MediumText>
            </View>
            <View style={styles.choice}>
              <Pressable accessibilityRole="button" accessibilityLabel={t('groupCalls.join')} onPress={() => void join(session)} style={[styles.big, styles.acceptBtn]}>
                {video ? <Video size={26} color={colors.black} /> : <Phone size={26} color={colors.black} />}
              </Pressable>
              <MediumText fontSize={13}>{t('groupCalls.join')}</MediumText>
            </View>
          </View>
        ) : phase === 'ended' ? null : (
          <View style={styles.controls}>
            <RoundButton label={t('calls.speaker')} onPress={toggleSpeaker} active={groupCall.speakerOn}>
              {groupCall.speakerOn ? <Volume2 size={22} color={colors.black} /> : <VolumeX size={22} color={colors.white} />}
            </RoundButton>
            <RoundButton label={t('calls.camera')} onPress={toggleCamera} disabled={!video} active={video && !groupCall.cameraOff}>
              {groupCall.cameraOff || !video ? <VideoOff size={22} color={colors.white} /> : <Video size={22} color={colors.black} />}
            </RoundButton>
            <RoundButton label={t(groupCall.muted ? 'calls.unmute' : 'calls.mute')} onPress={toggleMute} danger={groupCall.muted}>
              {groupCall.muted ? <MicOff size={22} color={colors.black} /> : <Mic size={22} color={colors.white} />}
            </RoundButton>
            <RoundButton label={t('calls.switchCamera')} onPress={switchCamera} disabled={!video || groupCall.cameraOff}>
              <SwitchCamera size={22} color={colors.white} />
            </RoundButton>
            <RoundButton label={t('calls.addPeople')} onPress={() => router.push('/calls/add')} disabled={phase !== 'active'}>
              <UserPlus size={22} color={colors.white} />
            </RoundButton>
            <RoundButton label={t('groupCalls.leave')} onPress={leave} danger>
              <PhoneOff size={22} color={colors.black} />
            </RoundButton>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  headerIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 12 },
  tile: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.cardStrong },
  tileCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tileLabel: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  tileStatus: { position: 'absolute', top: 8, left: 8, backgroundColor: '#000000CC', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  incomingBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  faces: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  incoming: { flexDirection: 'row', justifyContent: 'space-around', paddingBottom: 24 },
  choice: { alignItems: 'center', gap: 8 },
  big: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  declineBtn: { backgroundColor: colors.pureWhite },
  acceptBtn: { backgroundColor: colors.primary },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000000CC',
    borderRadius: radius.pill,
    padding: 10,
    marginHorizontal: 12,
    marginBottom: 8,
  },
  round: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // Off switches: clear frosted glass over the call.
  roundGlass: { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.28)' },
});

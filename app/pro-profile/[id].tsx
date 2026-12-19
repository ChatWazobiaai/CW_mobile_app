import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Globe, Link2, Mail, Nfc, Pencil, Phone, Share2, Tag } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';

import { Avatar, BoldText, Button, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { useMyProProfile } from '@/hooks/useMyProProfile';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { nfcState, openNfcSettings, startPhoneTag, stopPhoneTag, writeLinkToTag, cancelTagWrite, type NfcState } from '@/services/nfc';
import { openLink } from '@/services/openLink';
import { profileUrlOf } from '@/services/profileLink';
import { useAppSelector } from '@/store/hooks';
import { colors, radius } from '@/theme';
import type { PublicProProfile } from '@/types/shared';

function Row({ icon, label, value, onPress }: { icon: React.ReactNode; label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'link' : 'text'}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.rowIcon}>{icon}</View>
      <View style={styles.flex}>
        <RegularText fontSize={12} color={colors.gray}>
          {label}
        </RegularText>
        <MediumText fontSize={15} numberOfLines={2}>
          {value}
        </MediumText>
      </View>
    </Pressable>
  );
}

/** Tap-to-share over NFC: this phone acts as a tag, or writes the link onto a tag. */
function NfcSheet({ url, visible, onClose }: { url: string; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [state, setState] = useState<NfcState | null>(null);
  const [writing, setWriting] = useState(false);
  const pulse = useRef(new Animated.Value(0)).current;

  const check = useCallback(() => {
    void nfcState().then(setState);
  }, []);

  // Re-check when coming back from the phone's NFC settings.
  useFocusEffect(check);
  useEffect(() => {
    if (visible) check();
  }, [check, visible]);

  // Broadcast only while this sheet is open and NFC is ready.
  useEffect(() => {
    if (!visible || state !== 'ready') return undefined;
    startPhoneTag(url);
    const loop = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }), Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true })]));
    loop.start();
    return () => {
      loop.stop();
      stopPhoneTag();
    };
  }, [pulse, state, url, visible]);

  const writeTag = async () => {
    setWriting(true);
    try {
      await writeLinkToTag(url);
      toast.show(t('nfc.tagWritten'), 'success');
    } catch {
      toast.show(t('nfc.tagWriteFailed'), 'error');
    } finally {
      setWriting(false);
    }
  };

  const close = () => {
    if (writing) void cancelTagWrite();
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={close} closeLabel={t('common.close')}>
      <View style={styles.nfcBody}>
        {state === null ? (
          <ProgressBar style={{ width: 120 }} accessibilityLabel={t('common.loading')} />
        ) : state === 'unsupported' ? (
          <>
            <Nfc size={40} color={colors.gray} />
            <BoldText fontSize={18} center>
              {t('nfc.unsupportedTitle')}
            </BoldText>
            <RegularText center color={colors.gray}>
              {t('nfc.unsupported')}
            </RegularText>
            <Button title={t('nfc.shareLink')} icon={<Share2 size={18} color={colors.black} />} onPress={() => void Share.share({ message: url })} />
          </>
        ) : state === 'off' ? (
          <>
            <Nfc size={40} color={colors.white} />
            <BoldText fontSize={18} center>
              {t('nfc.offTitle')}
            </BoldText>
            <RegularText center color={colors.gray}>
              {t('nfc.off')}
            </RegularText>
            <Button title={t('nfc.turnOn')} onPress={openNfcSettings} />
          </>
        ) : (
          <>
            {state === 'ready' ? (
              <>
                <Animated.View style={[styles.nfcRing, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) }] }]}>
                  <Nfc size={44} color={colors.white} />
                </Animated.View>
                <BoldText fontSize={18} center>
                  {t('nfc.readyTitle')}
                </BoldText>
                <RegularText center color={colors.gray}>
                  {t('nfc.ready')}
                </RegularText>
              </>
            ) : (
              <>
                <Nfc size={40} color={colors.white} />
                <BoldText fontSize={18} center>
                  {t('nfc.writeOnlyTitle')}
                </BoldText>
                <RegularText center color={colors.gray}>
                  {t('nfc.writeOnly')}
                </RegularText>
              </>
            )}
            <Button
              variant="outline"
              title={writing ? t('nfc.holdTag') : t('nfc.writeTag')}
              icon={<Tag size={18} color={colors.white} />}
              loading={false}
              disabled={writing}
              onPress={() => void writeTag()}
            />
          </>
        )}
      </View>
    </Sheet>
  );
}

/** A professional profile: mine (with editing and NFC sharing) or someone else's. */
export default function ProProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const myId = useAppSelector((state) => state.user.user?._id ?? null);
  const isMine = params.id === 'me' || params.id === myId;
  const mine = useMyProProfile();
  const [other, setOther] = useState<PublicProProfile | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [nfcOpen, setNfcOpen] = useState(false);

  useEffect(() => {
    if (isMine || !params.id) return;
    let alive = true;
    api
      .getProProfile(params.id)
      .then((profile) => alive && (setOther(profile), setStatus('ready')))
      .catch(() => alive && setStatus('missing'));
    return () => {
      alive = false;
    };
  }, [isMine, params.id]);

  const profile = isMine ? mine.profile : other;
  const loading = isMine ? !mine.loaded : status === 'loading';

  if (loading) {
    return (
      <Screen>
        <ScreenHeader title={t('proProfile.title')} />
        <View style={styles.center}>
          <ProgressBar style={{ width: 120 }} accessibilityLabel={t('common.loading')} />
        </View>
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen>
        <ScreenHeader title={t('proProfile.title')} />
        <EmptyState
          icon={<Pencil size={30} color={colors.white} />}
          title={isMine ? t('proProfile.notSetUp') : t('proProfile.unavailable')}
          message={isMine ? t('proProfile.notSetUpHint') : undefined}
        />
        {isMine ? <Button title={t('proProfile.setupTitle')} onPress={() => router.push('/pro-profile/edit')} style={styles.cta} /> : null}
      </Screen>
    );
  }

  const url = profileUrlOf(profile);
  const open = (target: string) => openLink(router, target);

  return (
    <Screen>
      <ScreenHeader title={t('proProfile.title')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.head}>
          <Avatar uri={profile.profilePictureUrl} name={profile.name} size={88} />
          <BoldText fontSize={24} center>
            {profile.name}
          </BoldText>
          {profile.handle ? (
            <RegularText color={colors.gray} center>
              @{profile.handle}
            </RegularText>
          ) : null}
          <MediumText fontSize={16} center>
            {profile.title}
          </MediumText>
          {profile.bio ? (
            <RegularText center color={colors.gray} style={styles.bio}>
              {profile.bio}
            </RegularText>
          ) : null}
        </View>

        {isMine ? (
          <View style={styles.actions}>
            <Button title={t('nfc.shareViaNfc')} icon={<Nfc size={18} color={colors.black} />} onPress={() => setNfcOpen(true)} style={styles.flex} />
            <Pressable accessibilityRole="button" accessibilityLabel={t('proProfile.editTitle')} onPress={() => router.push('/pro-profile/edit')} style={styles.iconButton}>
              <Pencil size={20} color={colors.white} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('nfc.shareLink')} onPress={() => void Share.share({ message: url })} style={styles.iconButton}>
              <Share2 size={20} color={colors.white} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.card}>
          {profile.website ? <Row icon={<Globe size={18} color={colors.white} />} label={t('proProfile.website')} value={profile.website.replace(/^https?:\/\//, '')} onPress={() => open(profile.website!)} /> : null}
          {profile.email ? <Row icon={<Mail size={18} color={colors.white} />} label={t('proProfile.email')} value={profile.email} onPress={() => void Linking.openURL(`mailto:${profile.email}`)} /> : null}
          {profile.phone ? <Row icon={<Phone size={18} color={colors.white} />} label={t('proProfile.phone')} value={profile.phone} onPress={() => void Linking.openURL(`tel:${profile.phone}`)} /> : null}
          {profile.socials.map((link, index) => (
            <Row key={`s${index}`} icon={<Link2 size={18} color={colors.white} />} label={link.label} value={link.url.replace(/^https?:\/\//, '')} onPress={() => open(link.url)} />
          ))}
        </View>

        {profile.fields.length > 0 ? (
          <View style={styles.card}>
            {profile.fields.map((field, index) => (
              <View key={`f${index}`} style={styles.field}>
                <RegularText fontSize={12} color={colors.gray}>
                  {field.label}
                </RegularText>
                <MediumText fontSize={15} selectable>
                  {field.value}
                </MediumText>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
      {isMine ? <NfcSheet url={url} visible={nfcOpen} onClose={() => setNfcOpen(false)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cta: { margin: 16 },
  body: { gap: 16, paddingTop: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  head: { alignItems: 'center', gap: 6 },
  bio: { marginTop: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: { width: 48, height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.gray65, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  rowIcon: { width: 32, alignItems: 'center' },
  field: { paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  nfcBody: { alignItems: 'center', gap: 14, paddingVertical: 12 },
  nfcRing: { width: 110, height: 110, borderRadius: 55, borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});

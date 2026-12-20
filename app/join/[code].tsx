import { useLocalSearchParams } from 'expo-router';
import { Clock, Link2Off, ShieldCheck, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Avatar, BoldText, Button, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { errorMessage, type LocalErrorCode } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { useAppDispatch } from '@/store/hooks';
import { fetchConversations } from '@/store/slices/conversationsSlice';
import { colors, radius } from '@/theme';
import type { GroupInvitePreview } from '@/types/shared';

/** A group invite link (chatwazobiaai.com/open/join/<code>): see the group, then join or ask to join. */
export default function JoinGroupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ code: string }>();
  const code = typeof params.code === 'string' ? params.code : '';
  const [invite, setInvite] = useState<GroupInvitePreview | null>(null);
  const [failed, setFailed] = useState<LocalErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .groupInvitePreview(code)
      .then((found) => alive && setInvite(found))
      .catch((caught: unknown) => alive && setFailed(toApiError(caught).code as LocalErrorCode));
    return () => {
      alive = false;
    };
  }, [code]);

  const openChat = (preview: GroupInvitePreview) => router.replace({ pathname: '/chat/[id]', params: { id: preview.messagesArrayID } });

  const join = async () => {
    if (!invite) return;
    setBusy(true);
    try {
      const result = await api.joinGroupByInvite(code);
      if (result.status === 'joined') {
        await dispatch(fetchConversations());
        toast.show(t('groupInvite.joined', { name: result.invite.name }), 'success');
        openChat(result.invite);
      } else {
        setInvite(result.invite);
        toast.show(t('groupInvite.requestSent'), 'info');
      }
    } catch (caught) {
      toast.error(errorMessage(toApiError(caught).code as LocalErrorCode));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('groupInvite.title')} />
      {failed ? (
        <EmptyState icon={<Link2Off size={30} color={colors.white} />} title={t('groupInvite.invalid')} message={t('groupInvite.invalidHint')} />
      ) : !invite ? (
        <View style={styles.center}>
          <ProgressBar style={styles.loader} accessibilityLabel={t('common.loading')} />
        </View>
      ) : (
        <View style={styles.body}>
          <View style={styles.card}>
            <Avatar uri={invite.avatarUrl} name={invite.name} size={88} />
            <BoldText fontSize={24} center numberOfLines={2}>
              {invite.name}
            </BoldText>
            <View style={styles.meta}>
              <Users size={15} color={colors.gray} />
              <RegularText fontSize={14} color={colors.gray}>
                {t('groups.members', { count: invite.memberCount })}
              </RegularText>
            </View>
            {invite.sample.length > 0 ? (
              <View style={styles.faces}>
                {invite.sample.map((person, index) => (
                  <View key={person._id} style={[styles.face, index > 0 ? styles.faceOverlap : null]}>
                    <Avatar uri={person.profilePictureUrl} name={person.name} size={34} />
                  </View>
                ))}
              </View>
            ) : null}
            {invite.description ? (
              <RegularText fontSize={14} color={colors.gray} center>
                {invite.description}
              </RegularText>
            ) : null}
          </View>

          {invite.needsApproval && !invite.isMember ? (
            <View style={styles.note}>
              {invite.requested ? <Clock size={18} color={colors.white} /> : <ShieldCheck size={18} color={colors.white} />}
              <MediumText fontSize={14} style={styles.flex}>
                {invite.requested ? t('groupInvite.waiting') : t('groupInvite.approvalHint')}
              </MediumText>
            </View>
          ) : null}

          <View style={styles.flex} />
          {invite.isMember ? (
            <Button title={t('groupInvite.openChat')} onPress={() => openChat(invite)} />
          ) : invite.requested ? (
            <Button variant="outline" title={t('groupInvite.waitingShort')} disabled onPress={() => undefined} />
          ) : (
            <Button title={invite.needsApproval ? t('groupInvite.askToJoin') : t('groupInvite.join')} loading={busy} onPress={() => void join()} />
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loader: { width: 120 },
  body: { flex: 1, gap: 16, paddingTop: 12, paddingBottom: 16 },
  card: { alignItems: 'center', gap: 10, padding: 24, borderRadius: radius.lg, backgroundColor: colors.card },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  faces: { flexDirection: 'row', marginTop: 4 },
  face: { borderRadius: 19, borderWidth: 2, borderColor: colors.card },
  faceOverlap: { marginLeft: -10 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.card },
});

import { useLocalSearchParams } from 'expo-router';
import { CalendarClock, CalendarX2, Phone, Video } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Avatar, BoldText, Button, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { errorMessage, type LocalErrorCode } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { colors, radius } from '@/theme';
import type { ScheduledCallInvite } from '@/types/shared';
import { formatScheduleTime } from '@/utils/time';

/** A scheduled call invite link (chatwazobiaai.com/open/invite/call/<code>): add the call to my calls. */
export default function ScheduledCallInviteScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ code: string }>();
  const code = typeof params.code === 'string' ? params.code : '';
  const [invite, setInvite] = useState<ScheduledCallInvite | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .scheduledInvitePreview(code)
      .then((found) => alive && setInvite(found))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [code]);

  const accept = async () => {
    setBusy(true);
    try {
      await api.acceptScheduledInvite(code);
      toast.show(t('callInvite.added'), 'success');
      router.replace('/calls');
    } catch (caught) {
      toast.error(errorMessage(toApiError(caught).code as LocalErrorCode));
    } finally {
      setBusy(false);
    }
  };

  const unusable = invite && (invite.cancelled || invite.taken);
  const TypeIcon = invite?.type === 'video' ? Video : Phone;

  return (
    <Screen>
      <ScreenHeader title={t('callInvite.title')} />
      {failed || unusable ? (
        <EmptyState
          icon={<CalendarX2 size={30} color={colors.white} />}
          title={invite?.taken ? t('callInvite.taken') : t('callInvite.invalid')}
          message={invite?.taken ? t('callInvite.takenHint') : t('callInvite.invalidHint')}
        />
      ) : !invite ? (
        <View style={styles.center}>
          <ProgressBar style={styles.loader} accessibilityLabel={t('common.loading')} />
        </View>
      ) : (
        <View style={styles.body}>
          <View style={styles.card}>
            <Avatar uri={invite.organizer.profilePictureUrl} name={invite.organizer.name} size={80} />
            <BoldText fontSize={22} center numberOfLines={2}>
              {invite.mine ? t('callInvite.yours') : t('callInvite.from', { name: invite.organizer.name })}
            </BoldText>
            <View style={styles.when}>
              <TypeIcon size={16} color={colors.white} />
              <MediumText fontSize={15}>{invite.type === 'video' ? t('callInvite.video') : t('callInvite.voice')}</MediumText>
            </View>
            <View style={styles.when}>
              <CalendarClock size={16} color={colors.gray} />
              <RegularText fontSize={14} color={colors.gray}>
                {formatScheduleTime(invite.at)}
              </RegularText>
            </View>
            {invite.note ? (
              <RegularText fontSize={14} color={colors.gray} center>
                {invite.note}
              </RegularText>
            ) : null}
          </View>
          <View style={styles.flex} />
          {invite.mine || invite.accepted ? (
            <Button title={t('callInvite.openCalls')} onPress={() => router.replace('/calls')} />
          ) : (
            <Button title={t('callInvite.accept')} loading={busy} onPress={() => void accept()} />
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
  when: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});

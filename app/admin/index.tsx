import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { BadgeCheck, CalendarClock, Flag, Megaphone, Send, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { routeKey } from '@/components/admin/AdminParts';
import { BoldText, MediumText, RegularText, Screen, ScreenHeader, SettingsGroup, SettingsRow } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { colors, radius } from '@/theme';
import type { AdminOverview, AdminPush } from '@/types/shared';
import { formatClock } from '@/utils/time';

/** The admin home: numbers at a glance, and the way to pushes, the daily plan and reports. */
export default function AdminHome() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [pushes, setPushes] = useState<AdminPush[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [next, recent] = await Promise.all([api.adminOverview(), api.adminPushes()]);
      setOverview(next);
      setPushes(recent);
    } catch (caught) {
      toast.showError(codeOf(caught));
    }
  }, [toast]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const stat = (label: string, value: number | undefined) => (
    <View style={styles.stat}>
      <BoldText fontSize={22}>{value === undefined ? '–' : value.toLocaleString()}</BoldText>
      <RegularText fontSize={12} color={colors.gray}>
        {label}
      </RegularText>
    </View>
  );

  return (
    <Screen>
      <ScreenHeader title={t('admin.title')} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.white} onRefresh={() => { setRefreshing(true); void load().finally(() => setRefreshing(false)); }} />}
      >
        <View style={styles.stats}>
          {stat(t('admin.users'), overview?.users)}
          {stat(t('admin.reachable'), overview?.reachable)}
          {stat(t('admin.openReports'), overview?.openReports)}
        </View>

        <SettingsGroup>
          <SettingsRow icon={<Send size={18} color={colors.primary} />} title={t('admin.sendPush')} hint={t('admin.sendPushHint')} onPress={() => router.push('/admin/push')} />
          <SettingsRow icon={<BadgeCheck size={18} color={colors.primary} />} title={t('official.adminTitle')} hint={t('official.adminHint')} onPress={() => router.push('/admin/official')} />
          <SettingsRow icon={<CalendarClock size={18} color={colors.primary} />} title={t('admin.plan')} hint={t('admin.planHint')} onPress={() => router.push('/admin/plan')} />
          <SettingsRow
            icon={<Flag size={18} color={colors.primary} />}
            title={t('admin.reports')}
            value={overview?.openReports ? String(overview.openReports) : undefined}
            hint={t('admin.reportsHint')}
            onPress={() => router.push('/admin/reports')}
          />
        </SettingsGroup>

        <MediumText fontSize={14} color={colors.gray} style={styles.heading}>
          {t('admin.recent')}
        </MediumText>
        {pushes.length === 0 ? (
          <RegularText fontSize={14} color={colors.gray}>
            {t('admin.noPushes')}
          </RegularText>
        ) : (
          pushes.map((push) => (
            <View key={push._id} style={styles.push}>
              <View style={styles.pushIcon}>{push.automatic ? <CalendarClock size={16} color={colors.white} /> : push.audience === 'all' ? <Megaphone size={16} color={colors.white} /> : <Users size={16} color={colors.white} />}</View>
              <View style={styles.flex}>
                <MediumText fontSize={15} numberOfLines={1}>
                  {push.title}
                </MediumText>
                <RegularText fontSize={13} color={colors.grayLight} numberOfLines={2}>
                  {push.body}
                </RegularText>
                <RegularText fontSize={12} color={colors.gray}>
                  {`${t('admin.reachedCount', { count: push.reached })} · ${t(routeKey(push.route))} · ${new Date(push.createdAt).toLocaleDateString()} ${formatClock(push.createdAt)}`}
                </RegularText>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 12, gap: 16, paddingBottom: 48 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 2 },
  heading: { marginTop: 4 },
  push: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  pushIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});

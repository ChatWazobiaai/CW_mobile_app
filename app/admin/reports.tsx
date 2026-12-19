import { useRouter } from '@/hooks/useRouter';
import { Flag } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Chips } from '@/components/admin/AdminParts';
import { Avatar, Button, EmptyState, KeyboardScreen, MediumText, RegularText, Screen, ScreenHeader, TextField } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { colors, radius } from '@/theme';
import type { AdminReport } from '@/types/shared';

const TABS: ('open' | 'reviewed')[] = ['open', 'reviewed'];

/** Reports from users, newest first: dismiss them or warn the person reported. */
export default function AdminReportsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<'open' | 'reviewed'>('open');
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [warning, setWarning] = useState<{ id: string; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setReports(await api.adminReports(tab));
    } catch (caught) {
      toast.showError(codeOf(caught));
    }
  }, [tab, toast]);

  useEffect(() => {
    setReports(null);
    void load();
  }, [load]);

  const handle = async (report: AdminReport, action: 'dismiss' | 'warn', message?: string) => {
    setBusy(report._id);
    try {
      await api.adminHandleReport(report._id, action, message);
      toast.show(t(action === 'warn' ? 'admin.warned' : 'admin.dismissed', { name: report.target.name }), 'success');
      setWarning(null);
      await load();
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setBusy(null);
    }
  };

  const content =
    reports && reports.length === 0 ? (
      <EmptyState icon={<Flag size={30} color={colors.white} />} title={t(tab === 'open' ? 'admin.noOpenReports' : 'admin.noReviewed')} message={t('admin.reportsHint')} />
    ) : (
      (reports ?? []).map((report) => {
        const writing = warning?.id === report._id;
        return (
          <View key={report._id} style={styles.card}>
            <View style={styles.row}>
              <Avatar uri={report.target.profilePictureUrl} name={report.target.name} size={44} />
              <View style={styles.flex}>
                <MediumText fontSize={16} numberOfLines={1} onPress={() => router.push({ pathname: '/user/[id]', params: { id: report.target._id } })}>
                  {report.target.name || t('admin.unknownUser')}
                </MediumText>
                <RegularText fontSize={12} color={colors.gray}>
                  {t('admin.history', { reports: report.targetReports, warnings: report.targetWarnings })}
                </RegularText>
              </View>
              <View style={styles.reason}>
                <MediumText fontSize={12} color={colors.black}>
                  {t(`report.reason.${report.reason}`)}
                </MediumText>
              </View>
            </View>
            {report.messageText ? (
              <View style={styles.quote}>
                <RegularText fontSize={14} color={colors.grayLight}>
                  {report.messageText}
                </RegularText>
              </View>
            ) : null}
            {report.note ? (
              <RegularText fontSize={14}>{`“${report.note}”`}</RegularText>
            ) : null}
            <RegularText fontSize={12} color={colors.gray}>
              {t('admin.reportedBy', { name: report.reporter.name || t('admin.unknownUser'), date: new Date(report.createdAt).toLocaleString() })}
            </RegularText>
            {tab === 'open' ? (
              writing ? (
                <>
                  <TextField label={t('admin.warningMessage')} value={warning.text} onChangeText={(text) => setWarning({ id: report._id, text })} multiline maxLength={500} />
                  <View style={styles.actions}>
                    <Button title={t('common.cancel')} variant="outline" compact onPress={() => setWarning(null)} style={styles.flex} />
                    <Button title={t('admin.sendWarning')} compact disabled={warning.text.trim().length < 5} loading={busy === report._id} onPress={() => void handle(report, 'warn', warning.text.trim())} style={styles.flex} />
                  </View>
                </>
              ) : (
                <View style={styles.actions}>
                  <Button title={t('admin.dismiss')} variant="outline" compact loading={busy === report._id} onPress={() => void handle(report, 'dismiss')} style={styles.flex} />
                  <Button title={t('admin.warn')} compact onPress={() => setWarning({ id: report._id, text: t('admin.warningDefault') })} style={styles.flex} />
                </View>
              )
            ) : null}
          </View>
        );
      })
    );

  return (
    <Screen>
      <ScreenHeader title={t('admin.reports')} />
      <View style={styles.tabs}>
        <Chips options={TABS} value={tab} onChange={setTab} label={(value) => t(value === 'open' ? 'admin.tabOpen' : 'admin.tabReviewed')} />
      </View>
      {warning ? (
        <KeyboardScreen>{content}</KeyboardScreen>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.white} onRefresh={() => { setRefreshing(true); void load().finally(() => setRefreshing(false)); }} />}
        >
          {content}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { paddingVertical: 8 },
  list: { gap: 12, paddingVertical: 8, paddingBottom: 40 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 10, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  reason: { backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  quote: { borderLeftWidth: 2, borderLeftColor: colors.gray65, paddingLeft: 10 },
  actions: { flexDirection: 'row', gap: 10 },
});

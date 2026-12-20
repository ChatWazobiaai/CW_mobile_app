import { Check, MessageSquare, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { OfficialAvatar, VerifiedCheck } from '@/components/official/OfficialBadge';
import { Avatar, BoldText, Button, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, SearchField } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { colors, radius } from '@/theme';
import type { AdminPerson, OfficialSettings } from '@/types/shared';

/** Admin: who sees the official ChatWazobia AI chat (testers only, or everyone), and a way to post. */
export default function AdminOfficialScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const [settings, setSettings] = useState<OfficialSettings | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AdminPerson[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.adminOfficial().then(setSettings).catch((caught: unknown) => toast.showError(codeOf(caught)));
  }, [toast]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      api.adminUsers(q).then(setResults).catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const save = async (changes: { public?: boolean; testerIds?: string[] }) => {
    setSaving(true);
    try {
      setSettings(await api.adminSaveOfficial(changes));
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setSaving(false);
    }
  };

  const togglePublic = (on: boolean) => {
    if (!on) {
      void save({ public: false });
      return;
    }
    dialog.confirm({
      title: t('official.makePublicTitle'),
      message: t('official.makePublicMessage'),
      confirmLabel: t('official.makePublic'),
      onConfirm: () => void save({ public: true }),
    });
  };

  const testerIds = settings?.testers.map((person) => person._id) ?? [];
  const toggleTester = (person: AdminPerson) => {
    const on = testerIds.includes(person._id);
    void save({ testerIds: on ? testerIds.filter((id) => id !== person._id) : [...testerIds, person._id] });
  };

  if (!settings) {
    return (
      <Screen>
        <ScreenHeader title={t('official.adminTitle')} />
        <View style={styles.center}>
          <ProgressBar style={{ width: 120 }} accessibilityLabel={t('common.loading')} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={t('official.adminTitle')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <OfficialAvatar size={64} />
          <View style={styles.nameRow}>
            <BoldText fontSize={18}>ChatWazobia AI</BoldText>
            <VerifiedCheck size={18} />
          </View>
          <RegularText fontSize={13} color={colors.gray} center>
            {settings.public ? t('official.statusPublic') : t('official.statusTesters', { count: settings.testers.length })}
          </RegularText>
        </View>

        <View style={styles.card}>
          <View style={styles.flex}>
            <MediumText fontSize={15}>{t('official.public')}</MediumText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('official.publicHint')}
            </RegularText>
          </View>
          <Switch
            value={settings.public}
            disabled={saving}
            onValueChange={togglePublic}
            trackColor={{ true: colors.switchOn, false: colors.gray65 }}
            ios_backgroundColor={colors.gray65}
            thumbColor={colors.pureWhite}
            accessibilityLabel={t('official.public')}
          />
        </View>

        <Button title={t('official.openChat')} icon={<MessageSquare size={18} color={colors.black} />} onPress={() => router.push('/official')} />

        <MediumText fontSize={13} color={colors.gray}>
          {t('official.testers')}
        </MediumText>
        <RegularText fontSize={12} color={colors.gray}>
          {t('official.testersHint')}
        </RegularText>
        {settings.testers.map((person) => (
          <View key={person._id} style={styles.person}>
            <Avatar uri={person.profilePictureUrl} name={person.name} size={40} />
            <View style={styles.flex}>
              <MediumText fontSize={15} numberOfLines={1}>
                {person.name || person.phoneNumber}
              </MediumText>
              <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
                {person.handle ? `@${person.handle}` : person.phoneNumber}
              </RegularText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('official.removeTester', { name: person.name })} hitSlop={8} disabled={saving} onPress={() => toggleTester(person)}>
              <X size={18} color={colors.gray} />
            </Pressable>
          </View>
        ))}

        <SearchField value={query} onChangeText={setQuery} placeholder={t('admin.searchPeople')} clearLabel={t('chats.clearSearch')} />
        {results.map((person) => {
          const on = testerIds.includes(person._id);
          return (
            <Pressable
              key={person._id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={person.name}
              disabled={saving}
              onPress={() => toggleTester(person)}
              style={({ pressed }) => [styles.person, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Avatar uri={person.profilePictureUrl} name={person.name} size={40} />
              <View style={styles.flex}>
                <MediumText fontSize={15} numberOfLines={1}>
                  {person.name || person.phoneNumber}
                </MediumText>
                <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
                  {person.handle ? `@${person.handle}` : person.phoneNumber}
                </RegularText>
              </View>
              <View style={[styles.box, on && styles.boxOn]}>{on ? <Check size={14} color={colors.black} /> : null}</View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingVertical: 12, gap: 14, paddingBottom: 48 },
  hero: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: colors.gray65, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.white, borderColor: colors.white },
});

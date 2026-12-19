import { useRouter } from '@/hooks/useRouter';
import { Check, Send } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Chips, RoutePicker } from '@/components/admin/AdminParts';
import { Avatar, Button, KeyboardScreen, MediumText, RegularText, Screen, ScreenHeader, SearchField, TextField } from '@/components/ui';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { colors } from '@/theme';
import type { AdminPerson, AdminRoute } from '@/types/shared';

const AUDIENCES: ('all' | 'selected')[] = ['all', 'selected'];

/** Write a push and send it to everyone or to people the admin picks. */
export default function AdminPushScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [route, setRoute] = useState<AdminRoute>('/games');
  const [audience, setAudience] = useState<'all' | 'selected'>('all');
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<AdminPerson[]>([]);
  const [picked, setPicked] = useState<Map<string, AdminPerson>>(new Map());
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (audience !== 'selected') return;
    // Wait for typing to pause before searching.
    const timer = setTimeout(() => {
      api.adminUsers(query.trim()).then(setPeople).catch((caught: unknown) => toast.showError(codeOf(caught)));
    }, 300);
    return () => clearTimeout(timer);
  }, [audience, query, toast]);

  const toggle = (person: AdminPerson) =>
    setPicked((current) => {
      const next = new Map(current);
      if (next.has(person._id)) next.delete(person._id);
      else next.set(person._id, person);
      return next;
    });

  const ready = title.trim().length > 0 && body.trim().length > 0 && (audience === 'all' || picked.size > 0);

  const send = async () => {
    setSending(true);
    try {
      const { reached } = await api.adminPush({ title: title.trim(), body: body.trim(), route, audience, ...(audience === 'selected' ? { userIds: [...picked.keys()] } : {}) });
      toast.show(t('admin.sent', { count: reached }), 'success');
      router.back();
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setSending(false);
    }
  };

  const confirmSend = () => {
    if (audience === 'selected') return void send();
    dialog.confirm({ title: t('admin.confirmAllTitle'), message: t('admin.confirmAll'), confirmLabel: t('admin.send'), onConfirm: () => void send() });
  };

  // People already picked stay visible at the top, even when the search no longer shows them.
  const shown = [...picked.values(), ...people.filter((person) => !picked.has(person._id))];

  return (
    <Screen>
      <ScreenHeader title={t('admin.sendPush')} />
      <KeyboardScreen>
        <View style={styles.form}>
          <TextField label={t('admin.pushTitle')} value={title} onChangeText={setTitle} maxLength={60} />
          <TextField label={t('admin.pushBody')} value={body} onChangeText={setBody} maxLength={180} multiline />
          <MediumText fontSize={14} color={colors.gray}>
            {t('admin.opens')}
          </MediumText>
          <RoutePicker value={route} onChange={setRoute} />
          <MediumText fontSize={14} color={colors.gray}>
            {t('admin.audience')}
          </MediumText>
          <Chips options={AUDIENCES} value={audience} onChange={setAudience} label={(value) => t(value === 'all' ? 'admin.everyone' : 'admin.selected')} />
          {audience === 'all' ? (
            <RegularText fontSize={13} color={colors.gray}>
              {t('admin.everyoneHint')}
            </RegularText>
          ) : (
            <>
              <SearchField value={query} onChangeText={setQuery} placeholder={t('admin.searchPeople')} clearLabel={t('chats.clearSearch')} />
              <RegularText fontSize={13} color={colors.gray}>
                {t('admin.pickedCount', { count: picked.size })}
              </RegularText>
              {shown.map((person) => {
                const on = picked.has(person._id);
                return (
                  <Pressable
                    key={person._id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={person.name}
                    onPress={() => toggle(person)}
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
            </>
          )}
          <Button title={t('admin.send')} icon={<Send size={18} color={colors.black} />} onPress={confirmSend} disabled={!ready} loading={sending} />
        </View>
      </KeyboardScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14, paddingVertical: 12 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  flex: { flex: 1 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: colors.gray65, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.white, borderColor: colors.white },
});

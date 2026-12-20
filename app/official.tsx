import { Megaphone, Send, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { OfficialAvatar, VerifiedCheck } from '@/components/official/OfficialBadge';
import { BoldText, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { getSocket } from '@/services/socket';
import { codeOf } from '@/store/helpers';
import { useAppSelector } from '@/store/hooks';
import { colors, fontFamily, radius } from '@/theme';
import type { OfficialMessage } from '@/types/shared';
import { formatClock, formatDay } from '@/utils/time';

/**
 * The official ChatWazobia AI chat: news from the team. Nobody can reply; admins write here and
 * their message goes out as ChatWazobia AI.
 */
export default function OfficialChatScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const dialog = useDialog();
  const isAdmin = useAppSelector((state) => state.user.user?.isAdmin === true);
  const [messages, setMessages] = useState<OfficialMessage[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      setMessages(await api.officialMessages());
      void api.officialRead().catch(() => undefined);
    } catch (caught) {
      setMessages([]);
      toast.showError(codeOf(caught));
    }
  }, [toast]);

  useEffect(() => {
    void load();
    const socket = getSocket();
    const onMessage = (message: OfficialMessage) => {
      setMessages((current) => (current && !current.some((item) => item._id === message._id) ? [message, ...current] : current));
      void api.officialRead().catch(() => undefined);
    };
    const onChanged = () => void load();
    socket.on('official:message', onMessage);
    socket.on('official:changed', onChanged);
    return () => {
      socket.off('official:message', onMessage);
      socket.off('official:changed', onChanged);
    };
  }, [load]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const { message, reached } = await api.adminSendOfficial(text);
      setDraft('');
      setMessages((current) => (current?.some((item) => item._id === message._id) ? current : [message, ...(current ?? [])]));
      toast.show(t('official.sentTo', { count: reached }), 'success');
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setSending(false);
    }
  };

  const remove = (message: OfficialMessage) =>
    dialog.confirm({
      title: t('official.deleteTitle'),
      message: t('official.deleteMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: () =>
        void api
          .adminDeleteOfficial(message._id)
          .then(() => setMessages((current) => current?.filter((item) => item._id !== message._id) ?? null))
          .catch((caught: unknown) => toast.showError(codeOf(caught))),
    });

  const header = (
    <View style={styles.intro}>
      <OfficialAvatar size={72} />
      <View style={styles.nameRow}>
        <BoldText fontSize={20}>ChatWazobia AI</BoldText>
        <VerifiedCheck size={20} label={t('official.verified')} />
      </View>
      <RegularText fontSize={13} color={colors.gray} center>
        {t('official.intro')}
      </RegularText>
    </View>
  );

  return (
    <Screen>
      <ScreenHeader title="ChatWazobia AI" subtitle={t('official.subtitle')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}>
        {messages === null ? (
          <View style={styles.center}>
            <ProgressBar style={styles.loader} accessibilityLabel={t('common.loading')} />
          </View>
        ) : (
          <FlatList
            inverted
            data={messages}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.list}
            ListFooterComponent={header}
            ListEmptyComponent={<EmptyState icon={<Megaphone size={28} color={colors.gray} />} title={t('official.empty')} />}
            renderItem={({ item, index }) => {
              const older = messages[index + 1];
              const newDay = !older || formatDay(older.createdAt) !== formatDay(item.createdAt);
              return (
                <View>
                  {newDay ? (
                    <MediumText fontSize={12} color={colors.gray} center style={styles.day}>
                      {formatDay(item.createdAt)}
                    </MediumText>
                  ) : null}
                  <View style={styles.messageRow}>
                    <OfficialAvatar size={28} />
                    <Pressable
                      onLongPress={isAdmin ? () => remove(item) : undefined}
                      accessibilityHint={isAdmin ? t('official.deleteHint') : undefined}
                      style={styles.bubble}
                    >
                      <RegularText fontSize={15} selectable>
                        {item.text}
                      </RegularText>
                      <RegularText fontSize={11} color={colors.gray} style={styles.time}>
                        {formatClock(item.createdAt)}
                      </RegularText>
                    </Pressable>
                    {isAdmin ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={t('common.delete')} hitSlop={8} onPress={() => remove(item)}>
                        <Trash2 size={15} color={colors.gray} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            }}
          />
        )}
        {isAdmin ? (
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('official.writeAs')}
              placeholderTextColor={colors.gray}
              multiline
              maxLength={2000}
              style={styles.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.send')}
              disabled={!draft.trim() || sending}
              onPress={() => void send()}
              style={[styles.send, { opacity: !draft.trim() || sending ? 0.4 : 1 }]}
            >
              <Send size={18} color={colors.black} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.readOnly}>
            <RegularText fontSize={13} color={colors.gray} center>
              {t('official.readOnly')}
            </RegularText>
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loader: { width: 120 },
  list: { paddingVertical: 12, gap: 10, flexGrow: 1 },
  intro: { alignItems: 'center', gap: 8, paddingVertical: 24, paddingHorizontal: 24 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  day: { marginVertical: 10 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  bubble: { maxWidth: '78%', backgroundColor: colors.card, borderRadius: radius.lg, borderBottomLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 10 },
  time: { alignSelf: 'flex-end', marginTop: 4 },
  readOnly: { paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingVertical: 10 },
  input: { flex: 1, minHeight: 44, maxHeight: 140, borderRadius: 22, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, backgroundColor: colors.card, color: colors.white, fontFamily: fontFamily.regular, fontSize: 15 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pureWhite },
});

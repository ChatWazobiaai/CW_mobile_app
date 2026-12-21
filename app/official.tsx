import { Megaphone, Send, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, KeyboardAvoidingView, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { LinkActionsSheet } from '@/components/browser/LinkActionsSheet';
import { LinkPreviewCard } from '@/components/chat/LinkPreviewCard';
import { OfficialAvatar, VerifiedCheck } from '@/components/official/OfficialBadge';
import { useRouter } from '@/hooks/useRouter';
import { linksIn, openLink, splitLinks } from '@/services/openLink';
import { BoldText, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { getSocket } from '@/services/socket';
import { codeOf } from '@/store/helpers';
import { useAppSelector } from '@/store/hooks';
import { officialReadHere } from '@/hooks/useOfficial';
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
  const router = useRouter();
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const open = (url: string) => openLink(router, url);

  // Read on the server, and the chat list's badge clears right away.
  const markRead = () => {
    officialReadHere();
    // Again once saved: a count fetched in between would bring the old number back.
    void api.officialRead().then(officialReadHere).catch(() => undefined);
  };

  const load = useCallback(async () => {
    try {
      setMessages(await api.officialMessages());
      markRead();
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
      markRead();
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
      {/* Same as the chats: the composer rides up on the keyboard on both phones. */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        {messages === null ? (
          <View style={styles.center}>
            <ProgressBar style={styles.loader} accessibilityLabel={t('common.loading')} />
          </View>
        ) : messages.length === 0 ? (
          // Not in the flipped list, or it would show upside down.
          <View style={styles.emptyWrap}>
            {header}
            <EmptyState icon={<Megaphone size={28} color={colors.gray} />} title={t('official.empty')} />
          </View>
        ) : (
          <FlatList
            inverted
            data={messages}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.list}
            ListFooterComponent={header}
            renderItem={({ item, index }) => {
              const older = messages[index + 1];
              const newDay = !older || formatDay(older.createdAt) !== formatDay(item.createdAt);
              const firstLink = linksIn(item.text)[0] ?? null;
              return (
                <View>
                  {newDay ? (
                    <View style={styles.dayPill}>
                      <MediumText fontSize={12} color={colors.gray}>
                        {formatDay(item.createdAt)}
                      </MediumText>
                    </View>
                  ) : null}
                  <Pressable onLongPress={isAdmin ? () => remove(item) : undefined} accessibilityHint={isAdmin ? t('official.deleteHint') : undefined} style={styles.post}>
                    <View style={styles.postHead}>
                      <OfficialAvatar size={34} />
                      <View style={styles.postName}>
                        <MediumText fontSize={14}>ChatWazobia AI</MediumText>
                        <VerifiedCheck size={14} />
                        <RegularText fontSize={12} color={colors.gray}>
                          · {formatClock(item.createdAt)}
                        </RegularText>
                      </View>
                      {isAdmin ? (
                        <Pressable accessibilityRole="button" accessibilityLabel={t('common.delete')} hitSlop={10} onPress={() => remove(item)}>
                          <Trash2 size={15} color={colors.gray} />
                        </Pressable>
                      ) : null}
                    </View>
                    <RegularText fontSize={15} style={styles.postText} selectable>
                      {splitLinks(item.text).map((part, partIndex) =>
                        part.url ? (
                          <RegularText key={partIndex} fontSize={15} style={styles.link} onPress={() => open(part.url!)} onLongPress={() => setLinkFor(part.url)}>
                            {part.text}
                          </RegularText>
                        ) : (
                          part.text
                        ),
                      )}
                    </RegularText>
                    {firstLink ? <LinkPreviewCard url={firstLink} mine onOpen={open} onLongPress={setLinkFor} /> : null}
                  </Pressable>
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
            <Megaphone size={15} color={colors.gray} />
            <RegularText fontSize={13} color={colors.gray} center>
              {t('official.readOnly')}
            </RegularText>
          </View>
        )}
      </KeyboardAvoidingView>
      <LinkActionsSheet url={linkFor} onClose={() => setLinkFor(null)} onOpenHere={open} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loader: { width: 120 },
  emptyWrap: { flex: 1, justifyContent: 'center', gap: 8 },
  list: { paddingVertical: 12, gap: 12 },
  intro: { alignItems: 'center', gap: 8, paddingTop: 16, paddingBottom: 20, paddingHorizontal: 24 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayPill: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.card, marginVertical: 8 },
  post: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 10 },
  postHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  postName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  postText: { lineHeight: 22 },
  link: { textDecorationLine: 'underline' },
  readOnly: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingVertical: 10 },
  input: { flex: 1, minHeight: 44, maxHeight: 140, borderRadius: 22, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, backgroundColor: colors.card, color: colors.white, fontFamily: fontFamily.regular, fontSize: 15 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pureWhite },
});

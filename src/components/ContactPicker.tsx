import { SwipeRow } from '@/components/chat/SwipeRow';
import { blockUser } from '@/hooks/useModeration';
import { codeOf } from '@/store/helpers';
import { Ban, RefreshCw, UserRoundSearch, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  SectionList,
  Share,
  StyleSheet,
  View,
} from 'react-native';

import { Avatar, Button, EmptyState, MediumText, RegularText, SearchField, ShimmerList } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { MANUAL_CONTACT_PREFIX } from '@/services/contacts';
import { loadContacts, removeContact } from '@/store/slices/contactsSlice';
import { colors, radius } from '@/theme';
import type { ContactEntry } from '@/types/shared';

interface ContactPickerProps {
  /** Registered contacts only (calls) or registered plus an invite list (chats). */
  showInvites: boolean;
  onPick: (contact: ContactEntry) => void;
  /** Extra controls rendered at the end of a registered contact's row. */
  renderActions?: (contact: ContactEntry) => ReactNode;
  header?: ReactNode;
  emptyText: string;
  /** Ask for address-book access as soon as the list opens. */
  requestOnMount?: boolean;
  /** Contacts not on ChatWazobia are picked too, instead of offering an invite. */
  pickAll?: boolean;
  /** Puts people I've been chatting with on top, most recent first. */
  recentFirst?: boolean;
  /** Swipe left on someone on ChatWazobia to block them. */
  swipeToBlock?: boolean;
}

/** How many recent chats lead the list. */
const RECENT_LIMIT = 8;

export function ContactPicker({
  showInvites,
  onPick,
  renderActions,
  header,
  emptyText,
  requestOnMount = false,
  pickAll = false,
  recentFirst = false,
  swipeToBlock = false,
}: ContactPickerProps) {
  const [openRow, setOpenRow] = useState<string | null>(null);
  const { t } = useTranslation();
  const toast = useToast();
  const dialog = useDialog();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  const { items, loading, access } = useAppSelector((state) => state.contacts);
  const conversations = useAppSelector((state) => state.conversations.items);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (userId) void dispatch(loadContacts({ userId, requestAccess: requestOnMount }));
  }, [dispatch, requestOnMount, userId]);

  const refresh = (requestAccess: boolean) => {
    if (userId) void dispatch(loadContacts({ userId, requestAccess }));
  };

  const sections = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const digits = needle.replace(/\D/g, '');
    const matches = items
      .filter(
        (contact) =>
          !needle ||
          contact.contactName.toLowerCase().includes(needle) ||
          (digits.length > 0 && contact.phoneNumber.replace(/\D/g, '').includes(digits)),
      )
      .sort((a, b) => a.contactName.localeCompare(b.contactName));
    let registered = matches.filter((contact) => contact.contactUserId);
    const others = matches.filter((contact) => !contact.contactUserId);
    const result: { title: string; data: ContactEntry[] }[] = [];
    if (recentFirst) {
      // People from my latest one-to-one chats, newest first, whether or not contacts access is allowed.
      // A saved contact's name wins over the name they chose in the app.
      const byUser = new Map(items.filter((contact) => contact.contactUserId).map((contact) => [contact.contactUserId!, contact]));
      const recent: ContactEntry[] = [];
      for (const conversation of conversations) {
        const peer = conversation.peer;
        if (conversation.group || recent.some((entry) => entry.contactUserId === peer._id)) continue;
        const saved = byUser.get(peer._id);
        const entry: ContactEntry = saved ?? {
          recordID: `recent:${peer._id}`,
          contactName: peer.name,
          phoneNumber: peer.phoneNumber ?? '',
          contactUserId: peer._id,
          messagesArrayID: conversation.messagesArrayID,
          contactImage: peer.profilePictureUrl,
          online: peer.online,
          lastSeen: peer.lastSeen,
        };
        const matchesSearch =
          !needle ||
          entry.contactName.toLowerCase().includes(needle) ||
          (digits.length > 0 && entry.phoneNumber.replace(/\D/g, '').includes(digits));
        if (matchesSearch) recent.push(entry);
        if (recent.length >= RECENT_LIMIT) break;
      }
      if (recent.length > 0) {
        result.push({ title: t('chats.recentChats'), data: recent });
        const shownIds = new Set(recent.map((entry) => entry.contactUserId));
        registered = registered.filter((contact) => !shownIds.has(contact.contactUserId));
      }
    }
    if (registered.length > 0) result.push({ title: t('chats.onChatWazobia'), data: registered });
    if (showInvites && others.length > 0) result.push({ title: t('chats.inviteSection'), data: others });
    return result;
  }, [conversations, items, query, recentFirst, showInvites, t]);

  /** Contacts added inside the app can be removed here; address-book ones live on the device. */
  const confirmRemove = (contact: ContactEntry) => {
    if (!contact.recordID.startsWith(MANUAL_CONTACT_PREFIX)) return;
    dialog.confirm({
      title: t('contacts.remove'),
      message: t('contacts.removeConfirm', { name: contact.contactName }),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        void dispatch(removeContact(contact.recordID)).then((result) => {
          if (removeContact.rejected.match(result)) toast.showError(result.payload);
        });
      },
    });
  };

  const confirmBlock = (contact: ContactEntry) => {
    const peerId = contact.contactUserId;
    if (!peerId) return;
    dialog.confirm({
      title: t('block.confirmTitle', { name: contact.contactName }),
      message: t('block.confirmMessage'),
      confirmLabel: t('block.blockShort'),
      onConfirm: () => {
        void blockUser({
          _id: peerId,
          name: contact.contactName,
          phoneNumber: contact.phoneNumber,
          profilePictureUrl: contact.contactImage,
          online: contact.online,
          lastSeen: contact.lastSeen,
        })
          .then(() => toast.show(t('block.blocked', { name: contact.contactName }), 'success'))
          .catch((error: unknown) => toast.showError(codeOf(error)));
      },
    });
  };

  const invite = (contact: ContactEntry) => {
    void Share.share({ message: t('chats.inviteMessage') }, { dialogTitle: contact.contactName });
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <View style={styles.searchRow}>
        <View style={styles.flex}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('chats.searchPlaceholder')}
            clearLabel={t('common.close')}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chats.refresh')}
          onPress={() => refresh(true)}
          disabled={loading}
          style={styles.refresh}
        >
          {loading ? <ActivityIndicator color={colors.primary} /> : <RefreshCw size={18} color={colors.white} />}
        </Pressable>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.recordID}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            {header}
            {access === 'denied' || access === 'blocked' ? (
              <View style={styles.permission}>
                <RegularText fontSize={14} color={colors.gray}>
                  {t(access === 'blocked' ? 'contacts.blockedHint' : 'chats.contactsHint')}
                </RegularText>
                {access === 'blocked' ? (
                  <Button compact title={t('contacts.openSettings')} onPress={() => void Linking.openSettings()} />
                ) : (
                  <Button compact title={t('chats.allowContacts')} onPress={() => refresh(true)} />
                )}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ShimmerList rows={8} avatar={46} />
          ) : (
            <EmptyState
              icon={
                query ? (
                  <UserRoundSearch size={30} color={colors.primary} />
                ) : (
                  <Users size={30} color={colors.primary} />
                )
              }
              title={query ? t('chats.noContacts') : emptyText}
            />
          )
        }
        renderSectionHeader={({ section }) => (
          <MediumText fontSize={13} color={colors.gray} style={styles.section}>
            {section.title.toUpperCase()}
          </MediumText>
        )}
        renderItem={({ item }) => {
          const registered = Boolean(item.contactUserId);
          const row = (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.contactName}
              onPress={() => (registered || pickAll ? onPick(item) : invite(item))}
              onLongPress={() => confirmRemove(item)}
              delayLongPress={350}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Avatar uri={item.contactImage} name={item.contactName} size={46} online={registered && item.online} />
              <View style={styles.text}>
                <MediumText fontSize={16} numberOfLines={1}>
                  {item.contactName}
                </MediumText>
                <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                  {item.phoneNumber}
                </RegularText>
              </View>
              {registered ? (
                renderActions?.(item)
              ) : pickAll ? null : (
                <View style={styles.invite}>
                  <MediumText fontSize={13} color={colors.primary}>
                    {t('common.invite')}
                  </MediumText>
                </View>
              )}
            </Pressable>
          );
          if (!swipeToBlock || !registered) return row;
          return (
            <SwipeRow
              left={[]}
              right={[{ key: 'block', label: t('block.blockShort'), icon: Ban, tone: 'danger', onPress: () => confirmBlock(item) }]}
              open={openRow === item.recordID ? 'right' : null}
              onOpenChange={(side) => setOpenRow(side ? item.recordID : null)}
            >
              {row}
            </SwipeRow>
          );
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  refresh: {
    width: 50,
    height: 50,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingVertical: 12, flexGrow: 1 },
  header: { gap: 12 },
  permission: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 12 },
  section: { marginTop: 16, marginBottom: 6, marginLeft: 4, letterSpacing: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  text: { flex: 1, gap: 2 },
  invite: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
});

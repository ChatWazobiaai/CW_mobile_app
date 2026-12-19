import { RefreshCw, UserRoundSearch, Users } from 'lucide-react-native';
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
}

export function ContactPicker({
  showInvites,
  onPick,
  renderActions,
  header,
  emptyText,
  requestOnMount = false,
  pickAll = false,
}: ContactPickerProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const dialog = useDialog();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  const { items, loading, access } = useAppSelector((state) => state.contacts);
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
    const registered = matches.filter((contact) => contact.contactUserId);
    const others = matches.filter((contact) => !contact.contactUserId);
    const result: { title: string; data: ContactEntry[] }[] = [];
    if (registered.length > 0) result.push({ title: t('chats.onChatWazobia'), data: registered });
    if (showInvites && others.length > 0) result.push({ title: t('chats.inviteSection'), data: others });
    return result;
  }, [items, query, showInvites, t]);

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
          return (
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
              ) : (
                <View style={styles.invite}>
                  <MediumText fontSize={13} color={colors.primary}>
                    {t('common.invite')}
                  </MediumText>
                </View>
              )}
            </Pressable>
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

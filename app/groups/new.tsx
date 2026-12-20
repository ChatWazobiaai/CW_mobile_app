import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Check, ChevronLeft, ChevronRight, Link2, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, Share, StyleSheet, View } from 'react-native';
import { groupInviteUrl } from '@/utils/inviteLinks';

import { Avatar, Button, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, SearchField, TextField } from '@/components/ui';
import { errorMessage, type LocalErrorCode } from '@/i18n';
import { api, toApiError } from '@/services/api';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { conversationUpdated } from '@/store/slices/conversationsSlice';
import { colors } from '@/theme';

interface Candidate {
  userId: string;
  name: string;
  photo: string | null;
  detail: string;
}

const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();

/**
 * Picks people for a group. Three uses, chosen by params:
 * - nothing: create a group from your contacts on ChatWazobia;
 * - `parentId`: create a team inside that group, from its members;
 * - `addTo`: add people to an existing group or team.
 */
export default function NewGroupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const params = useLocalSearchParams<{ parentId?: string; addTo?: string }>();
  const parentId = typeof params.parentId === 'string' ? params.parentId : null;
  const addTo = typeof params.addTo === 'string' ? params.addTo : null;
  const myId = useAppSelector((state) => state.user.user?._id ?? '');
  const contacts = useAppSelector((state) => state.contacts.items);
  const conversations = useAppSelector((state) => state.conversations.items);
  // Where to pick people from: anyone I chat with, my contacts, or the members of another group.
  const [source, setSource] = useState<'recent' | 'contacts' | 'groups'>('recent');
  const [fromGroup, setFromGroup] = useState<{ id: string; name: string; people: Candidate[] | null } | null>(null);

  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  // People from a group: the parent's members for a team, or (when adding) who is already in.
  const [pool, setPool] = useState<Candidate[] | null>(null);
  const [already, setAlready] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState<LocalErrorCode | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        if (parentId) {
          const parent = await api.getGroup(parentId);
          setPool(
            parent.members
              .filter((member) => member.user._id !== myId)
              .map((member) => ({ userId: member.user._id, name: member.user.name, photo: member.user.profilePictureUrl, detail: member.user.phoneNumber })),
          );
        }
        if (addTo) {
          const target = await api.getGroup(addTo);
          setAlready(new Set(target.members.map((member) => member.user._id)));
          // A team can only take people from its parent group.
          if (target.parentGroupId) {
            const parent = await api.getGroup(target.parentGroupId);
            setPool(
              parent.members.map((member) => ({ userId: member.user._id, name: member.user.name, photo: member.user.profilePictureUrl, detail: member.user.phoneNumber })),
            );
          }
        }
      } catch (caught) {
        setLoadError(toApiError(caught).code as LocalErrorCode);
      }
    };
    void load();
  }, [addTo, myId, parentId]);

  const fromContacts = useMemo<Candidate[]>(() => {
    const seen = new Set<string>();
    const list: Candidate[] = [];
    for (const contact of contacts) {
      if (!contact.contactUserId || contact.contactUserId === myId || seen.has(contact.contactUserId)) continue;
      seen.add(contact.contactUserId);
      list.push({ userId: contact.contactUserId, name: contact.contactName, photo: contact.contactImage, detail: contact.phoneNumber });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [contacts, myId]);

  // Everyone in my chat list (not just saved contacts), most recent first.
  const fromChats = useMemo<Candidate[]>(() => {
    const seen = new Set<string>();
    const list: Candidate[] = [];
    for (const chat of conversations) {
      if (chat.group || chat.peer.deleted || chat.peer._id === myId || seen.has(chat.peer._id)) continue;
      seen.add(chat.peer._id);
      list.push({ userId: chat.peer._id, name: chat.peer.name, photo: chat.peer.profilePictureUrl, detail: chat.peer.phoneNumber });
    }
    return list;
  }, [conversations, myId]);
  const myGroups = useMemo(
    () => conversations.filter((chat) => chat.group && chat.group._id !== addTo && chat.group._id !== parentId),
    [addTo, conversations, parentId],
  );
  const pickGroup = (id: string, groupName: string) => {
    setFromGroup({ id, name: groupName, people: null });
    api
      .getGroup(id)
      .then((detail) =>
        setFromGroup({
          id,
          name: groupName,
          people: detail.members
            .filter((member) => member.user._id !== myId && !member.user.deleted)
            .map((member) => ({ userId: member.user._id, name: member.user.name, photo: member.user.profilePictureUrl, detail: member.user.phoneNumber })),
        }),
      )
      .catch((caught: unknown) => {
        setFromGroup(null);
        toast.error(errorMessage(toApiError(caught).code as LocalErrorCode));
      });
  };
  // A team picks only from its parent group; otherwise the chosen source.
  const sourceList = pool ?? (source === 'recent' ? fromChats : source === 'contacts' ? fromContacts : fromGroup?.people ?? []);
  const candidates = sourceList.filter((candidate) => !already.has(candidate.userId));
  const showGroupList = !pool && source === 'groups' && !fromGroup;

  const shareLink = async () => {
    if (!addTo) return;
    try {
      const url = groupInviteUrl(await api.groupInviteCode(addTo));
      await Share.share({ message: t('groupInvite.shareMessage', { url }), url });
    } catch (caught) {
      toast.error(errorMessage(toApiError(caught).code as LocalErrorCode));
    }
  };
  const needle = fold(query.trim());
  const shown = needle ? candidates.filter((candidate) => fold(`${candidate.name} ${candidate.detail}`).includes(needle)) : candidates;
  const waiting = ((parentId || addTo) && pool === null && already.size === 0 && !loadError) || false;

  const toggle = (userId: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });

  const submit = async () => {
    setSaving(true);
    try {
      if (addTo) {
        const result = await api.addGroupMembers(addTo, [...picked]);
        if (result.requested > 0) toast.success(t('groups.sentForApproval', { count: result.requested }));
        else if (result.invited) toast.success(t('groupInvite.sentInvites', { count: result.invited }));
        else toast.success(t('groups.added', { count: result.added || picked.size }));
        router.back();
        return;
      }
      const group = await api.createGroup({ name: name.trim(), memberIds: [...picked], ...(parentId ? { parentGroupId: parentId } : {}) });
      // Show the new chat at once; the server's update follows.
      dispatch(
        conversationUpdated({
          messagesArrayID: group.messagesArrayID,
          peer: { _id: group._id, name: group.name, phoneNumber: '', profilePictureUrl: group.avatarUrl, online: false, lastSeen: null },
          group,
          lastMessage: null,
          unreadCount: 0,
          updatedAt: new Date().toISOString(),
        }),
      );
      router.replace({ pathname: '/chat/[id]', params: { id: group.messagesArrayID } });
    } catch (caught) {
      toast.error(errorMessage(toApiError(caught).code as LocalErrorCode));
    } finally {
      setSaving(false);
    }
  };

  const title = addTo ? t('groups.addMembers') : parentId ? t('groups.newTeam') : t('groups.newGroup');
  const canSubmit = addTo ? picked.size > 0 : name.trim().length > 0;

  return (
    <Screen>
      <ScreenHeader title={title} />
      {addTo ? null : (
        <TextField label={parentId ? t('groups.teamName') : t('groups.groupName')} value={name} onChangeText={setName} maxLength={60} autoFocus />
      )}
      <View style={styles.search}>
        <SearchField value={query} onChangeText={setQuery} placeholder={t('chats.searchPlaceholder')} clearLabel={t('chats.clearSearch')} />
      </View>
      {addTo && !pool ? (
        <Pressable accessibilityRole="button" onPress={() => void shareLink()} style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.7 : 1 }]}>
          <View style={styles.linkIcon}>
            <Link2 size={18} color={colors.black} />
          </View>
          <View style={styles.flex}>
            <MediumText fontSize={15}>{t('groupInvite.shareLink')}</MediumText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('groupInvite.shareLinkHint')}
            </RegularText>
          </View>
          <ChevronRight size={18} color={colors.gray} />
        </Pressable>
      ) : null}

      {pool ? null : (
        <View style={styles.sources}>
          {(['recent', 'contacts', 'groups'] as const).map((key) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: source === key }}
              onPress={() => {
                setSource(key);
                setFromGroup(null);
              }}
              style={[styles.source, source === key ? styles.sourceOn : null]}
            >
              <MediumText fontSize={14} color={source === key ? colors.black : colors.white}>
                {t(`groupInvite.source.${key}`)}
              </MediumText>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.labelRow}>
        {fromGroup && !pool ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('groupInvite.allGroups')} hitSlop={10} onPress={() => setFromGroup(null)} style={styles.backToGroups}>
            <ChevronLeft size={16} color={colors.gray} />
            <MediumText fontSize={13} color={colors.gray} numberOfLines={1}>
              {fromGroup.name}
            </MediumText>
          </Pressable>
        ) : (
          <MediumText fontSize={13} color={colors.gray}>
            {pool ? t('groups.fromGroup') : t(`groupInvite.sourceLabel.${source}`)}
          </MediumText>
        )}
        <MediumText fontSize={13} color={colors.gray}>
          {t('groups.selected', { count: picked.size })}
        </MediumText>
      </View>

      {waiting || (fromGroup && fromGroup.people === null) ? (
        <ProgressBar style={styles.loader} accessibilityLabel={t('common.loading')} />
      ) : loadError ? (
        <RegularText center color={colors.gray}>
          {errorMessage(loadError)}
        </RegularText>
      ) : showGroupList ? (
        <FlatList
          data={myGroups}
          keyExtractor={(item) => item.messagesArrayID}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState icon={<Users size={28} color={colors.gray} />} title={t('groupInvite.noOtherGroups')} />}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => pickGroup(item.group!._id, item.peer.name)} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
              <Avatar uri={item.peer.profilePictureUrl} name={item.peer.name} size={42} />
              <View style={styles.flex}>
                <MediumText fontSize={16} numberOfLines={1}>
                  {item.peer.name}
                </MediumText>
                <RegularText fontSize={13} color={colors.gray}>
                  {t('groups.members', { count: item.group!.memberCount })}
                </RegularText>
              </View>
              <ChevronRight size={18} color={colors.gray} />
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(item) => item.userId}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState icon={<Check size={28} color={colors.gray} />} title={t('groups.nobodyToAdd')} />}
          renderItem={({ item }) => {
            const on = picked.has(item.userId);
            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(item.userId)}
                style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Avatar uri={item.photo} name={item.name} size={42} />
                <View style={styles.flex}>
                  <MediumText fontSize={16} numberOfLines={1}>
                    {item.name}
                  </MediumText>
                  <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                    {item.detail}
                  </RegularText>
                </View>
                <View style={[styles.box, on ? styles.boxOn : null]}>{on ? <Check size={16} color={colors.black} /> : null}</View>
              </Pressable>
            );
          }}
        />
      )}

      <Button
        title={addTo ? t('groups.addCount', { count: picked.size }) : parentId ? t('groups.createTeam') : t('groups.create')}
        loading={saving}
        disabled={!canSubmit}
        onPress={() => void submit()}
        style={styles.submit}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: { marginTop: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 6, gap: 12 },
  backToGroups: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1 },
  sources: { flexDirection: 'row', gap: 8, marginTop: 12 },
  source: { paddingHorizontal: 14, height: 34, borderRadius: 17, justifyContent: 'center', backgroundColor: colors.card },
  sourceOn: { backgroundColor: colors.pureWhite },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 12, borderRadius: 16, backgroundColor: colors.card },
  linkIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pureWhite },
  loader: { width: 120, alignSelf: 'center', marginTop: 30 },
  list: { paddingBottom: 20, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  box: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.gray65, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.white, borderColor: colors.white },
  submit: { marginBottom: 12 },
});

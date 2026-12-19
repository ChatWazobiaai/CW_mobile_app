import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Check } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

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

  const candidates = (pool ?? fromContacts).filter((candidate) => !already.has(candidate.userId));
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
      <MediumText fontSize={13} color={colors.gray} style={styles.label}>
        {parentId || pool ? t('groups.fromGroup') : t('groups.fromContacts')} · {t('groups.selected', { count: picked.size })}
      </MediumText>

      {waiting ? (
        <ProgressBar style={styles.loader} accessibilityLabel={t('common.loading')} />
      ) : loadError ? (
        <RegularText center color={colors.gray}>
          {errorMessage(loadError)}
        </RegularText>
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
  label: { marginTop: 14, marginBottom: 6 },
  loader: { width: 120, alignSelf: 'center', marginTop: 30 },
  list: { paddingBottom: 20, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  box: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.gray65, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.white, borderColor: colors.white },
  submit: { marginBottom: 12 },
});

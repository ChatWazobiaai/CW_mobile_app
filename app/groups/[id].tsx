import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { ChevronRight, Crown, LogOut, Pencil, Shield, UserPlus, Users, Check, ShieldCheck, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { SharedItems } from '@/components/chat/SharedItems';
import { Avatar, BoldText, Button, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, Sheet, TextField } from '@/components/ui';
import { useGroup } from '@/hooks/useGroup';
import { errorMessage, type LocalErrorCode } from '@/i18n';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { conversationRemoved } from '@/store/slices/conversationsSlice';
import { colors, radius } from '@/theme';
import type { GroupMember, GroupRole } from '@/types/shared';

const RANK: Record<GroupRole, number> = { owner: 3, admin: 2, member: 1 };

/** A group's or team's info: members and roles, its teams, and leaving. */
export default function GroupInfoScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const params = useLocalSearchParams<{ id: string }>();
  const groupId = typeof params.id === 'string' ? params.id : '';
  const myId = useAppSelector((state) => state.user.user?._id ?? '');
  const { group, setGroup, error } = useGroup(groupId);
  const [acting, setActing] = useState<GroupMember | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  const fail = (caught: unknown) => toast.error(errorMessage(toApiError(caught).code as LocalErrorCode));

  if (!group) {
    return (
      <Screen>
        <ScreenHeader title={t('groups.info')} />
        {error ? (
          <EmptyState icon={<Users size={30} color={colors.white} />} title={errorMessage(error)} />
        ) : (
          <View style={styles.center}>
            <ProgressBar style={{ width: 120 }} accessibilityLabel={t('common.loading')} />
          </View>
        )}
      </Screen>
    );
  }

  const isTeam = group.parentGroupId !== null;
  const admin = group.myRole !== 'member';
  const roleLabel = (role: GroupRole) => t(`groups.role.${role}`);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (caught) {
      fail(caught);
    } finally {
      setBusy(false);
      setActing(null);
    }
  };

  const leave = () =>
    dialog.confirm({
      title: isTeam ? t('groups.leaveTeamTitle', { name: group.name }) : t('groups.leaveTitle', { name: group.name }),
      message: isTeam ? t('groups.leaveTeamMessage') : t('groups.leaveMessage'),
      confirmLabel: t('groups.leave'),
      onConfirm: () => {
        void api
          .removeGroupMember(group._id, myId)
          .then(() => {
            dispatch(conversationRemoved(group.messagesArrayID));
            router.dismissTo('/chats');
          })
          .catch(fail);
      },
    });

  const saveName = () =>
    void run(async () => {
      setGroup(await api.updateGroup(group._id, { name: newName.trim() }));
      setRenaming(false);
    });

  const openTeam = (team: (typeof group.teams)[number]) => {
    if (team.isMember) {
      router.push({ pathname: '/chat/[id]', params: { id: team.messagesArrayID } });
      return;
    }
    dialog.confirm({
      title: t('groups.joinTeamTitle', { name: team.name }),
      message: t('groups.joinTeamMessage'),
      confirmLabel: t('groups.join'),
      onConfirm: () => {
        void api
          .joinTeam(team._id)
          .then(() => router.push({ pathname: '/chat/[id]', params: { id: team.messagesArrayID } }))
          .catch(fail);
      },
    });
  };

  // What I may do to the member in the sheet: never to myself or to someone of my rank or above.
  const canManage = acting && acting.user._id !== myId && RANK[group.myRole] > RANK[acting.role];

  return (
    <Screen>
      <ScreenHeader title={isTeam ? t('groups.teamInfo') : t('groups.info')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Avatar uri={group.avatarUrl} name={group.name} size={96} />
          <View style={styles.nameRow}>
            <BoldText fontSize={24} center numberOfLines={2}>
              {group.name}
            </BoldText>
            {admin ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('groups.rename')}
                hitSlop={8}
                onPress={() => {
                  setNewName(group.name);
                  setRenaming(true);
                }}
              >
                <Pencil size={18} color={colors.gray} />
              </Pressable>
            ) : null}
          </View>
          <RegularText fontSize={14} color={colors.gray} center>
            {isTeam ? t('groups.teamOf', { name: group.parentName ?? '' }) + ' · ' : ''}
            {t('groups.members', { count: group.memberCount })}
          </RegularText>
        </View>

        {!isTeam ? (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <MediumText fontSize={13} color={colors.gray}>
                {t('groups.teams')}
              </MediumText>
              {admin ? (
                <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/groups/new', params: { parentId: group._id } })}>
                  <MediumText fontSize={14} color={colors.primary}>
                    {t('groups.newTeam')}
                  </MediumText>
                </Pressable>
              ) : null}
            </View>
            {group.teams.length === 0 ? (
              <RegularText fontSize={14} color={colors.gray}>
                {admin ? t('groups.noTeamsAdmin') : t('groups.noTeams')}
              </RegularText>
            ) : (
              group.teams.map((team) => (
                <Pressable key={team._id} accessibilityRole="button" onPress={() => openTeam(team)} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
                  <View style={styles.teamIcon}>
                    <Users size={18} color={colors.white} />
                  </View>
                  <View style={styles.flex}>
                    <MediumText fontSize={16} numberOfLines={1}>
                      {team.name}
                    </MediumText>
                    <RegularText fontSize={13} color={colors.gray}>
                      {t('groups.members', { count: team.memberCount })}
                      {team.isMember ? '' : ` · ${t('groups.notJoined')}`}
                    </RegularText>
                  </View>
                  <ChevronRight size={18} color={colors.gray} />
                </Pressable>
              ))
            )}
          </View>
        ) : null}

        {admin ? (
          <View style={styles.approveRow}>
            <ShieldCheck size={20} color={colors.white} />
            <View style={styles.flex}>
              <MediumText fontSize={15}>{t('groups.approveMembers')}</MediumText>
              <RegularText fontSize={12} color={colors.gray}>
                {t('groups.approveMembersHint')}
              </RegularText>
            </View>
            <Switch
              value={group.approveMembers}
              disabled={busy}
              onValueChange={(on) => void run(async () => setGroup(await api.updateGroup(group._id, { approveMembers: on })))}
              trackColor={{ true: colors.switchOn, false: colors.gray65 }}
              ios_backgroundColor={colors.gray65}
              thumbColor={colors.pureWhite}
              accessibilityLabel={t('groups.approveMembers')}
            />
          </View>
        ) : null}

        {admin && group.requests.length > 0 ? (
          <View style={styles.section}>
            <MediumText fontSize={13} color={colors.gray} style={styles.sectionLabel}>
              {t('groups.requests', { count: group.requests.length })}
            </MediumText>
            {group.requests.map((request) => (
              <View key={request.user._id} style={styles.row}>
                <Avatar userId={request.user._id} uri={request.user.profilePictureUrl} name={request.user.name} size={42} />
                <View style={styles.flex}>
                  <MediumText fontSize={16} numberOfLines={1}>
                    {request.user.name}
                  </MediumText>
                  <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
                    {t('groups.addedBy', { name: request.requestedBy.name })}
                  </RegularText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('groups.decline', { name: request.user.name })}
                  disabled={busy}
                  onPress={() => void run(async () => setGroup(await api.answerGroupRequest(group._id, request.user._id, false)))}
                  style={({ pressed }) => [styles.answer, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <X size={18} color={colors.white} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('groups.accept', { name: request.user.name })}
                  disabled={busy}
                  onPress={() => void run(async () => setGroup(await api.answerGroupRequest(group._id, request.user._id, true)))}
                  style={({ pressed }) => [styles.answer, styles.answerYes, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <Check size={18} color={colors.black} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <MediumText fontSize={13} color={colors.gray}>
              {t('groups.members', { count: group.memberCount })}
            </MediumText>
            {admin || !isTeam ? (
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/groups/new', params: { addTo: group._id } })} style={styles.addRow}>
                <UserPlus size={16} color={colors.primary} />
                <MediumText fontSize={14} color={colors.primary}>
                  {t('groups.addMembers')}
                </MediumText>
              </Pressable>
            ) : null}
          </View>
          {group.members.map((member) => {
            const me = member.user._id === myId;
            return (
              <Pressable
                key={member.user._id}
                accessibilityRole="button"
                onPress={() => (me ? undefined : setActing(member))}
                style={({ pressed }) => [styles.row, { opacity: pressed && !me ? 0.7 : 1 }]}
              >
                <Avatar userId={member.user._id} uri={member.user.profilePictureUrl} name={member.user.name} size={42} online={member.user.online} />
                <View style={styles.flex}>
                  <MediumText fontSize={16} numberOfLines={1}>
                    {me ? t('scoreboard.you', { name: member.user.name }) : member.user.name}
                  </MediumText>
                  <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                    {member.user.phoneNumber}
                  </RegularText>
                </View>
                {member.role !== 'member' ? (
                  <View style={styles.badge}>
                    {member.role === 'owner' ? <Crown size={12} color={colors.black} /> : <Shield size={12} color={colors.black} />}
                    <MediumText fontSize={11} color={colors.black}>
                      {roleLabel(member.role)}
                    </MediumText>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <SharedItems messagesArrayID={group.messagesArrayID} />

        <Button variant="danger" icon={<LogOut size={18} color={colors.white} />} title={isTeam ? t('groups.leaveTeam') : t('groups.leave')} onPress={leave} />
      </ScrollView>

      <Sheet visible={acting !== null} onClose={() => setActing(null)} closeLabel={t('common.close')}>
        {acting ? (
          <>
            <View style={styles.sheetHead}>
              <Avatar uri={acting.user.profilePictureUrl} name={acting.user.name} size={56} />
              <BoldText fontSize={18} center>
                {acting.user.name}
              </BoldText>
              <RegularText fontSize={13} color={colors.gray} center>
                {roleLabel(acting.role)}
              </RegularText>
            </View>
            <Button
              variant="outline"
              title={t('groups.viewProfile')}
              onPress={() => {
                const id = acting.user._id;
                setActing(null);
                router.push({ pathname: '/user/[id]', params: { id } });
              }}
            />
            {canManage ? (
              <>
                <Button
                  variant="outline"
                  loading={busy}
                  title={acting.role === 'admin' ? t('groups.makeMember') : t('groups.makeAdmin')}
                  onPress={() =>
                    void run(async () => setGroup(await api.setGroupRole(group._id, acting.user._id, acting.role === 'admin' ? 'member' : 'admin')))
                  }
                />
                <Button
                  variant="danger"
                  loading={busy}
                  title={t('groups.remove', { name: acting.user.name })}
                  onPress={() =>
                    void run(async () => {
                      const next = await api.removeGroupMember(group._id, acting.user._id);
                      if (next) setGroup(next);
                    })
                  }
                />
              </>
            ) : null}
          </>
        ) : null}
      </Sheet>

      <Sheet visible={renaming} onClose={() => setRenaming(false)} closeLabel={t('common.close')}>
        <TextField label={isTeam ? t('groups.teamName') : t('groups.groupName')} value={newName} onChangeText={setNewName} maxLength={60} autoFocus />
        <Button title={t('common.save')} loading={busy} disabled={!newName.trim()} onPress={saveName} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 12, paddingBottom: 40, gap: 24 },
  hero: { alignItems: 'center', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  section: { gap: 4 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  teamIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  sheetHead: { alignItems: 'center', gap: 6 },
  approveRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 14 },
  sectionLabel: { marginBottom: 6 },
  answer: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  answerYes: { backgroundColor: colors.pureWhite },
});

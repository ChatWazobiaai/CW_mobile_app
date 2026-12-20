import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import * as Clipboard from 'expo-clipboard';
import { Archive, ArchiveRestore, Bell, BellOff, Copy, Crown, Flag, Link2, LockKeyhole, LogOut, Pencil, RefreshCw, Share2, Shield, Star, StarOff, Trash2, UserPlus, Users, Check, ChevronDown, ChevronUp, ShieldCheck, X, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';

import { ReportSheet, type ReportTarget } from '@/components/moderation/ReportSheet';
import { useChatPrefs } from '@/hooks/useChatPrefs';
import { groupInviteUrl } from '@/utils/inviteLinks';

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
/** Members shown before "See all". */
const MEMBER_PREVIEW = 8;

/** One row in the group's action list; `danger` is red (leave, delete, report). */
function ActionRow({ icon: Icon, label, onPress, danger, first }: { icon: LucideIcon; label: string; onPress: () => void; danger?: boolean; first?: boolean }) {
  const tint = danger ? DANGER : colors.white;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.action, first ? null : styles.actionDivider, { backgroundColor: pressed ? colors.cardStrong : 'transparent' }]}
    >
      <View style={[styles.actionIcon, danger ? styles.actionIconDanger : null]}>
        <Icon size={18} color={tint} />
      </View>
      <MediumText fontSize={15} color={tint} style={styles.flex}>
        {label}
      </MediumText>
    </Pressable>
  );
}

/** A round shortcut under the group's name: add people, invite link, mute. */
function QuickAction({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.quick, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={styles.quickIcon}>
        <Icon size={20} color={colors.white} />
      </View>
      <MediumText fontSize={12} center numberOfLines={1} color={colors.gray}>
        {label}
      </MediumText>
    </Pressable>
  );
}

const DANGER = '#E5383B';

/** A group's info: shortcuts, members and roles, invite link, my settings for the chat, and leaving. */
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
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const prefs = useChatPrefs(group?.messagesArrayID ?? `g${groupId}`, group?.name ?? '');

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

  // Teams are gone from the app: an old team shows and works like any other group.
  const isTeam = false;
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

  const openLink = async (reset = false) => {
    setLinkOpen(true);
    if (link && !reset) return;
    try {
      setLink(groupInviteUrl(await api.groupInviteCode(group._id, reset)));
      if (reset) toast.show(t('groupInvite.linkReset'), 'success');
    } catch (caught) {
      setLinkOpen(false);
      fail(caught);
    }
  };
  const shareLink = () => link && void Share.share({ message: t('groupInvite.shareMessage', { url: link }), url: link });
  const copyLink = () =>
    link &&
    void Clipboard.setStringAsync(link).then(() => toast.show(t('groupInvite.copied'), 'success'));
  const confirmReset = () =>
    dialog.confirm({
      title: t('groupInvite.resetTitle'),
      message: t('groupInvite.resetMessage'),
      confirmLabel: t('groupInvite.reset'),
      onConfirm: () => void openLink(true),
    });
  const goToChats = () => router.dismissTo('/chats');

  const saveName = () =>
    void run(async () => {
      setGroup(await api.updateGroup(group._id, { name: newName.trim() }));
      setRenaming(false);
    });

  // What I may do to the member in the sheet: never to myself or to someone of my rank or above.
  const canManage = acting && acting.user._id !== myId && RANK[group.myRole] > RANK[acting.role];

  // Owner first, then admins, then everyone else; me at the top of my rank.
  const sortedMembers = [...group.members].sort((a, b) => RANK[b.role] - RANK[a.role] || Number(b.user._id === myId) - Number(a.user._id === myId));
  const shownMembers = showAll ? sortedMembers : sortedMembers.slice(0, MEMBER_PREVIEW);
  const addPeople = () => router.push({ pathname: '/groups/new', params: { addTo: group._id } });

  return (
    <Screen>
      <ScreenHeader
        title=""
        right={
          admin ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('groups.rename')}
              hitSlop={8}
              onPress={() => {
                setNewName(group.name);
                setRenaming(true);
              }}
              style={({ pressed }) => [styles.headerButton, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Pencil size={17} color={colors.white} />
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.avatarRing}>
            <Avatar uri={group.avatarUrl} name={group.name} size={108} />
          </View>
          <BoldText fontSize={26} center numberOfLines={2} style={styles.heroName}>
            {group.name}
          </BoldText>
          <View style={styles.heroMeta}>
            <Users size={14} color={colors.gray} />
            <RegularText fontSize={14} color={colors.gray}>
              {t('groupInvite.groupLabel')} · {t('groups.members', { count: group.memberCount })}
            </RegularText>
          </View>
        </View>

        <View style={styles.quickRow}>
          <QuickAction icon={UserPlus} label={t('groupInvite.add')} onPress={addPeople} />
          <QuickAction icon={Link2} label={t('groupInvite.link')} onPress={() => void openLink()} />
          <QuickAction icon={prefs.muted ? Bell : BellOff} label={t(prefs.muted ? 'chats.unmute' : 'chats.mute')} onPress={prefs.toggleMute} />
          <QuickAction icon={prefs.favourite ? StarOff : Star} label={t(prefs.favourite ? 'chats.unfavourite' : 'chats.favourite')} onPress={prefs.toggleFavourite} />
        </View>

        {admin ? (
          <View>
            <MediumText fontSize={13} color={colors.gray} style={styles.sectionLabel}>
              {t('groupInvite.adminTools')}
            </MediumText>
            <View style={styles.card}>
              <View style={styles.action}>
                <View style={styles.actionIcon}>
                  <ShieldCheck size={18} color={colors.white} />
                </View>
                <View style={styles.flex}>
                  <MediumText fontSize={15}>{t('groups.approveMembers')}</MediumText>
                  <RegularText fontSize={12} color={colors.gray} numberOfLines={2}>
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
              {group.requests.map((request) => (
                <View key={request.user._id} style={[styles.memberRow, styles.actionDivider]}>
                  <Avatar userId={request.user._id} uri={request.user.profilePictureUrl} name={request.user.name} size={40} />
                  <View style={styles.flex}>
                    <MediumText fontSize={15} numberOfLines={1}>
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
                    <X size={17} color={colors.white} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('groups.accept', { name: request.user.name })}
                    disabled={busy}
                    onPress={() => void run(async () => setGroup(await api.answerGroupRequest(group._id, request.user._id, true)))}
                    style={({ pressed }) => [styles.answer, styles.answerYes, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Check size={17} color={colors.black} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View>
          <MediumText fontSize={13} color={colors.gray} style={styles.sectionLabel}>
            {t('groups.members', { count: group.memberCount })}
          </MediumText>
          <View style={styles.card}>
            <ActionRow first icon={UserPlus} label={t('groups.addMembers')} onPress={addPeople} />
            <ActionRow icon={Link2} label={t('groupInvite.shareLink')} onPress={() => void openLink()} />
            {shownMembers.map((member) => {
              const me = member.user._id === myId;
              return (
                <Pressable
                  key={member.user._id}
                  accessibilityRole="button"
                  disabled={me}
                  onPress={() => setActing(member)}
                  style={({ pressed }) => [styles.memberRow, styles.actionDivider, { backgroundColor: pressed ? colors.cardStrong : 'transparent' }]}
                >
                  <Avatar userId={member.user._id} uri={member.user.profilePictureUrl} name={member.user.name} size={40} online={member.user.online} />
                  <View style={styles.flex}>
                    <MediumText fontSize={15} numberOfLines={1}>
                      {me ? t('scoreboard.you', { name: member.user.name }) : member.user.name}
                    </MediumText>
                    <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
                      {member.user.phoneNumber}
                    </RegularText>
                  </View>
                  {member.role !== 'member' ? (
                    <View style={[styles.badge, member.role === 'owner' ? styles.badgeOwner : null]}>
                      {member.role === 'owner' ? <Crown size={11} color={colors.black} /> : <Shield size={11} color={colors.white} />}
                      <MediumText fontSize={11} color={member.role === 'owner' ? colors.black : colors.white}>
                        {roleLabel(member.role)}
                      </MediumText>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
            {sortedMembers.length > MEMBER_PREVIEW ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAll((value) => !value)}
                style={({ pressed }) => [styles.seeAll, styles.actionDivider, { opacity: pressed ? 0.7 : 1 }]}
              >
                <MediumText fontSize={14}>
                  {showAll ? t('groupInvite.showLess') : t('groupInvite.seeAll', { count: sortedMembers.length })}
                </MediumText>
                {showAll ? <ChevronUp size={16} color={colors.white} /> : <ChevronDown size={16} color={colors.white} />}
              </Pressable>
            ) : null}
          </View>
        </View>

        <SharedItems messagesArrayID={group.messagesArrayID} />

        <View style={styles.card}>
          <ActionRow first icon={prefs.archived ? ArchiveRestore : Archive} label={t(prefs.archived ? 'chats.unarchive' : 'chats.archive')} onPress={prefs.toggleArchive} />
          <ActionRow icon={LockKeyhole} label={t('groupInvite.lockChat')} onPress={() => prefs.lock(goToChats)} />
        </View>

        <View style={styles.card}>
          {group.myRole !== 'owner' ? (
            <ActionRow first danger icon={Flag} label={t('groupInvite.report')} onPress={() => setReporting({ groupId: group._id, name: group.name })} />
          ) : null}
          <ActionRow first={group.myRole === 'owner'} danger icon={Trash2} label={t('groupInvite.deleteChat')} onPress={() => prefs.confirmDelete(goToChats)} />
          <ActionRow danger icon={LogOut} label={t('groups.leave')} onPress={leave} />
        </View>
      </ScrollView>

      <ReportSheet target={reporting} onClose={() => setReporting(null)} />

      <Sheet visible={linkOpen} onClose={() => setLinkOpen(false)} closeLabel={t('common.close')}>
        <View style={styles.sheetHead}>
          <View style={styles.linkBadge}>
            <Link2 size={24} color={colors.black} />
          </View>
          <BoldText fontSize={18} center>
            {t('groupInvite.linkTitle')}
          </BoldText>
          <RegularText fontSize={13} color={colors.gray} center>
            {group.approveMembers ? t('groupInvite.linkHintApprove') : t('groupInvite.linkHint')}
          </RegularText>
        </View>
        <View style={styles.linkBox}>
          {link ? (
            <RegularText fontSize={14} numberOfLines={2} selectable>
              {link}
            </RegularText>
          ) : (
            <ProgressBar style={{ width: 120, alignSelf: 'center' }} accessibilityLabel={t('common.loading')} />
          )}
        </View>
        <Button title={t('groupInvite.share')} icon={<Share2 size={18} color={colors.black} />} disabled={!link} onPress={shareLink} />
        <Button variant="outline" title={t('groupInvite.copy')} icon={<Copy size={18} color={colors.white} />} disabled={!link} onPress={copyLink} />
        {admin ? <Button variant="outline" title={t('groupInvite.reset')} icon={<RefreshCw size={18} color={colors.white} />} onPress={confirmReset} /> : null}
      </Sheet>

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
  content: { paddingTop: 4, paddingBottom: 48, gap: 22 },
  headerButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  hero: { alignItems: 'center', gap: 6 },
  avatarRing: { padding: 4, borderRadius: 60, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  heroName: { paddingHorizontal: 12 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quick: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: colors.card },
  quickIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardStrong },
  sectionLabel: { marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: radius.lg, backgroundColor: colors.card, overflow: 'hidden' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 56, paddingVertical: 8 },
  actionDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  actionIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardStrong },
  actionIconDanger: { backgroundColor: '#E5383B26' },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.cardStrong, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 },
  badgeOwner: { backgroundColor: colors.pureWhite },
  seeAll: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 48 },
  answer: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardStrong },
  answerYes: { backgroundColor: colors.pureWhite },
  sheetHead: { alignItems: 'center', gap: 6 },
  linkBadge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pureWhite, marginBottom: 4 },
  linkBox: { padding: 14, borderRadius: radius.md, backgroundColor: colors.cardStrong, minHeight: 52, justifyContent: 'center' },
});

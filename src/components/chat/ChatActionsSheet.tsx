import { Archive, ArchiveRestore, Ban, ChevronRight, Flag, LockKeyhole, LogOut, Pin, PinOff, Star, StarOff, Trash2, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar, BoldText, MediumText, RegularText, Sheet } from '@/components/ui';
import { colors, radius } from '@/theme';
import type { Conversation } from '@/types/shared';

const DANGER = '#E5383B';

export interface ChatActionsState {
  pinned: boolean;
  favourite: boolean;
  archived: boolean;
  blocked: boolean;
}

export interface ChatActionsHandlers {
  onPin: () => void;
  onFavourite: () => void;
  onArchive: () => void;
  onHide: () => void;
  onBlock: () => void;
  onReport: () => void;
  onDelete: () => void;
  onLeave: () => void;
  onViewProfile: () => void;
}

interface Row {
  key: string;
  label: string;
  icon: LucideIcon;
  danger?: boolean;
  onPress: () => void;
}

/**
 * "More" for a chat in the list: who it is (photo, name, number) and everything else you can do
 * with the chat. The sheet closes first, then the action runs, so a confirm dialog never sits on it.
 */
export function ChatActionsSheet({
  chat,
  state,
  handlers,
  onClose,
}: {
  chat: Conversation | null;
  state: ChatActionsState;
  handlers: ChatActionsHandlers;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const peer = chat?.peer;
  // A person (not a group, not a deleted account) can be blocked, reported and viewed.
  const person = chat && !chat.group && !chat.peer.deleted;
  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  const rows: Row[] = chat
    ? [
        { key: 'pin', label: t(state.pinned ? 'chats.unpin' : 'chats.pin'), icon: state.pinned ? PinOff : Pin, onPress: run(handlers.onPin) },
        { key: 'fav', label: t(state.favourite ? 'chats.unfavourite' : 'chats.favourite'), icon: state.favourite ? StarOff : Star, onPress: run(handlers.onFavourite) },
        { key: 'archive', label: t(state.archived ? 'chats.unarchive' : 'chats.archive'), icon: state.archived ? ArchiveRestore : Archive, onPress: run(handlers.onArchive) },
        // Moves the chat to Hidden chats, which a secret phrase locks.
        { key: 'hide', label: t('groupInvite.lockChat'), icon: LockKeyhole, onPress: run(handlers.onHide) },
        ...(person
          ? [
              { key: 'block', label: t(state.blocked ? 'block.unblockShort' : 'block.blockShort'), icon: Ban, onPress: run(handlers.onBlock) },
              { key: 'report', label: t('chats.report'), icon: Flag, onPress: run(handlers.onReport) },
            ]
          : []),
        ...(chat.group ? [{ key: 'report-group', label: t('groupInvite.report'), icon: Flag, danger: true, onPress: run(handlers.onReport) }] : []),
        { key: 'delete', label: t('groupInvite.deleteChat'), icon: Trash2, danger: true, onPress: run(handlers.onDelete) },
        ...(chat.group ? [{ key: 'leave', label: t('groups.leave'), icon: LogOut, danger: true, onPress: run(handlers.onLeave) }] : []),
      ]
    : [];

  const subtitle = chat?.group
    ? t('chats.memberCount', { count: chat.group.memberCount })
    : peer?.deleted
      ? t('chat.accountDeleted')
      : peer?.phoneNumber || null;

  return (
    <Sheet visible={chat !== null} onClose={onClose} closeLabel={t('common.close')}>
      {peer ? (
        <View style={styles.body}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.viewProfile', { name: peer.name })}
            disabled={!person}
            onPress={run(handlers.onViewProfile)}
            style={({ pressed }) => [styles.person, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Avatar uri={peer.profilePictureUrl} name={peer.name} size={60} online={peer.online} />
            <View style={styles.personText}>
              <BoldText fontSize={18} numberOfLines={1}>
                {peer.name}
              </BoldText>
              {subtitle ? (
                <RegularText fontSize={14} color={colors.gray} numberOfLines={1}>
                  {subtitle}
                </RegularText>
              ) : null}
            </View>
            {person ? <ChevronRight size={20} color={colors.gray} /> : null}
          </Pressable>

          <View style={styles.group}>
            {rows.map((row, index) => {
              const Icon = row.icon;
              const tint = row.danger ? DANGER : colors.white;
              return (
                <Pressable
                  key={row.key}
                  accessibilityRole="button"
                  accessibilityLabel={row.label}
                  onPress={row.onPress}
                  style={({ pressed }) => [styles.row, index > 0 ? styles.divider : null, { backgroundColor: pressed ? colors.cardStrong : 'transparent' }]}
                >
                  <View style={[styles.icon, row.danger ? styles.iconDanger : null]}>
                    <Icon size={18} color={tint} />
                  </View>
                  <MediumText fontSize={15} color={tint} style={styles.label}>
                    {row.label}
                  </MediumText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card },
  personText: { flex: 1, gap: 3 },
  group: { borderRadius: radius.lg, backgroundColor: colors.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 54 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardStrong },
  iconDanger: { backgroundColor: '#E5383B26' },
  label: { flex: 1 },
});

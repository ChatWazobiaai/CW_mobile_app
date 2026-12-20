import { useTranslation } from 'react-i18next';

import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { conversationRemoved, fetchConversations } from '@/store/slices/conversationsSlice';
import { setUser, updateProfile } from '@/store/slices/userSlice';

const NONE: string[] = [];
const NO_MUTES: Record<string, string> = {};
const HOUR = 60 * 60 * 1000;

/** My own settings for one chat (a person or a group): mute, favourite, archive and lock away. */
export function useChatPrefs(messagesArrayID: string, name: string) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const favourites = useAppSelector((state) => state.user.user?.favouriteChats ?? NONE);
  const archived = useAppSelector((state) => state.user.user?.archivedChats ?? NONE);
  const pinned = useAppSelector((state) => state.user.user?.pinnedChats ?? NONE);
  const mutedChats = useAppSelector((state) => state.user.user?.mutedChats ?? NO_MUTES);

  const until = mutedChats[messagesArrayID];
  const muted = Boolean(until && new Date(until).getTime() > Date.now());
  const favourite = favourites.includes(messagesArrayID);
  const isArchived = archived.includes(messagesArrayID);

  const save = (changes: { favouriteChats?: string[]; archivedChats?: string[]; pinnedChats?: string[] }) =>
    void dispatch(updateProfile(changes)).then((result) => {
      if (updateProfile.rejected.match(result)) toast.showError(result.payload);
    });

  const setMute = (value: string | null) =>
    void api
      .muteChat(messagesArrayID, value)
      .then((user) => dispatch(setUser(user)))
      .catch((error: unknown) => toast.showError(codeOf(error)));

  const toggleMute = () => {
    if (muted) {
      setMute(null);
      return;
    }
    const choices = [
      { label: t('chats.mute12h'), ms: 12 * HOUR },
      { label: t('chats.mute1d'), ms: 24 * HOUR },
      { label: t('chats.mute3d'), ms: 3 * 24 * HOUR },
      { label: t('chats.mute7d'), ms: 7 * 24 * HOUR },
      { label: t('chats.mute1m'), ms: 30 * 24 * HOUR },
      { label: t('chats.mute1y'), ms: 365 * 24 * HOUR },
    ];
    dialog.show({
      title: t('chats.muteTitle'),
      message: name,
      actions: [
        ...choices.map((choice) => ({ label: choice.label, onPress: () => setMute(new Date(Date.now() + choice.ms).toISOString()) })),
        { label: t('common.cancel'), style: 'cancel' as const },
      ],
    });
  };

  const toggleFavourite = () =>
    save({ favouriteChats: favourite ? favourites.filter((id) => id !== messagesArrayID) : [messagesArrayID, ...favourites] });

  const toggleArchive = () => {
    if (isArchived) {
      save({ archivedChats: archived.filter((id) => id !== messagesArrayID) });
      toast.show(t('chats.unarchived', { name }), 'info');
    } else {
      save({ archivedChats: [messagesArrayID, ...archived], pinnedChats: pinned.filter((id) => id !== messagesArrayID) });
      toast.show(t('chats.archivedToast', { name }), 'info');
    }
  };

  /** Moves the chat to Hidden chats, which a secret phrase can lock. */
  const lock = (after?: () => void) => {
    dispatch(conversationRemoved(messagesArrayID));
    toast.show(t('chats.hidden', { name }), 'info');
    after?.();
    void api
      .hideChat(messagesArrayID)
      .then((user) => dispatch(setUser(user)))
      .catch((error: unknown) => {
        toast.showError(codeOf(error));
        void dispatch(fetchConversations());
      });
  };

  /** Clears the chat for me only, after a confirm. */
  const confirmDelete = (after?: () => void) =>
    dialog.confirm({
      title: t('chats.deleteTitle'),
      message: t('chats.deleteBody', { name }),
      confirmLabel: t('chats.delete'),
      onConfirm: () => {
        void api
          .deleteChat(messagesArrayID)
          .then((user) => {
            dispatch(setUser(user));
            dispatch(conversationRemoved(messagesArrayID));
            after?.();
          })
          .catch((error: unknown) => toast.showError(codeOf(error)));
      },
    });

  return { muted, favourite, archived: isArchived, toggleMute, toggleFavourite, toggleArchive, lock, confirmDelete };
}

import { useFocusEffect } from 'expo-router';
import { Eye, EyeOff, KeyRound, LockKeyhole } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { SwipeRow } from '@/components/chat/SwipeRow';
import { Avatar, BoldText, Button, EmptyState, IconButton, MediumText, RegularText, Screen, ScreenHeader, Sheet, TextField } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchConversations } from '@/store/slices/conversationsSlice';
import { setUser } from '@/store/slices/userSlice';
import { colors, radius } from '@/theme';
import type { Conversation } from '@/types/shared';
import { messagePreview } from '@/utils/messages';
import { formatListTime } from '@/utils/time';

/** Chats taken off the main list. With a secret phrase set, they open only after it is typed. */
export default function HiddenChatsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const dispatch = useAppDispatch();
  const hasPhrase = useAppSelector((state) => state.user.user?.hasHiddenPhrase ?? false);
  const [items, setItems] = useState<Conversation[] | null>(null);
  // The phrase that opened the list, kept only while this screen is open.
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [phrase, setPhrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [setup, setSetup] = useState(false);
  const [next, setNext] = useState('');
  const [current, setCurrent] = useState('');

  const load = useCallback(
    async (secret?: string) => {
      setBusy(true);
      setError(null);
      try {
        setItems(await api.hiddenChats(secret));
        if (secret) setUnlocked(secret);
      } catch (caught) {
        const code = toApiError(caught).code;
        if (code === 'PHRASE_INCORRECT' || code === 'PHRASE_LOCKED') setError(t(`errors.${code}`));
        else if (code !== 'PHRASE_REQUIRED') toast.showError(code);
      }
      setBusy(false);
    },
    [t, toast],
  );

  // No phrase: the list opens straight away. With one, it waits until it's typed.
  useFocusEffect(
    useCallback(() => {
      if (!hasPhrase) void load();
      else if (unlocked) void load(unlocked);
    }, [hasPhrase, load, unlocked]),
  );

  const locked = hasPhrase && !unlocked;

  const unhide = (item: Conversation) => {
    setItems((list) => list?.filter((entry) => entry.messagesArrayID !== item.messagesArrayID) ?? null);
    void api
      .unhideChat(item.messagesArrayID)
      .then((user) => {
        dispatch(setUser(user));
        void dispatch(fetchConversations());
        toast.show(t('hidden.unhidden', { name: item.peer.name }), 'success');
      })
      .catch((caught: unknown) => toast.showError(toApiError(caught).code));
  };

  // Forgot it: the phrase goes, and so does every hidden chat on my side, so nothing hidden is exposed.
  const confirmReset = () =>
    dialog.confirm({
      title: t('hidden.resetTitle'),
      message: t('hidden.resetMessage'),
      confirmLabel: t('hidden.resetConfirm'),
      onConfirm: () =>
        void api
          .resetHiddenPhrase()
          .then((user) => {
            dispatch(setUser(user));
            void dispatch(fetchConversations());
            toast.show(t('hidden.resetDone'), 'success');
            router.back();
          })
          .catch((caught: unknown) => toast.showError(toApiError(caught).code)),
    });

  const savePhrase = (remove: boolean) => {
    setBusy(true);
    void api
      .setHiddenPhrase(remove ? null : next, hasPhrase ? current : undefined)
      .then((user) => {
        dispatch(setUser(user));
        setSetup(false);
        setNext('');
        setCurrent('');
        setUnlocked(remove ? null : next);
        toast.show(t(remove ? 'hidden.phraseRemoved' : 'hidden.phraseSaved'), 'success');
      })
      .catch((caught: unknown) => toast.showError(toApiError(caught).code))
      .finally(() => setBusy(false));
  };

  return (
    <Screen>
      <ScreenHeader
        title={t('hidden.title')}
        right={
          locked ? undefined : (
            <IconButton label={t(hasPhrase ? 'hidden.changePhrase' : 'hidden.setPhrase')} onPress={() => setSetup(true)}>
              <KeyRound size={19} color={colors.white} />
            </IconButton>
          )
        }
      />
      {locked ? (
        <View style={styles.lock}>
          <View style={styles.lockIcon}>
            <LockKeyhole size={28} color={colors.white} />
          </View>
          <BoldText fontSize={18}>{t('hidden.enterPhrase')}</BoldText>
          <TextField
            label={t('hidden.phrase')}
            value={phrase}
            onChangeText={setPhrase}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            error={error}
            onSubmitEditing={() => void load(phrase)}
            returnKeyType="go"
          />
          <Button title={t('hidden.open')} loading={busy} disabled={phrase.trim().length === 0} onPress={() => void load(phrase)} />
          <Pressable accessibilityRole="button" onPress={confirmReset} style={styles.remove}>
            <MediumText fontSize={14} color={colors.gray}>
              {t('hidden.forgot')}
            </MediumText>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items ?? []}
          keyExtractor={(item) => item.messagesArrayID}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <RegularText fontSize={13} color={colors.gray} style={styles.hint}>
              {t(hasPhrase ? 'hidden.hintLocked' : 'hidden.hint')}
            </RegularText>
          }
          ListEmptyComponent={
            items ? <EmptyState icon={<EyeOff size={30} color={colors.gray} />} title={t('hidden.empty')} message={t('hidden.emptyHint')} /> : undefined
          }
          renderItem={({ item }) => (
            <SwipeRow
              left={[{ key: 'pin', label: t('hidden.unhide'), icon: Eye, onPress: () => unhide(item) }]}
              right={[]}
              open={openRow === item.messagesArrayID ? 'left' : null}
              onOpenChange={(side) => setOpenRow(side ? item.messagesArrayID : null)}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.peer.name}
                onPress={() => (openRow ? setOpenRow(null) : router.push({ pathname: '/chat/[id]', params: { id: item.messagesArrayID } }))}
                style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Avatar userId={item.peer._id} uri={item.peer.profilePictureUrl} name={item.peer.name} size={50} />
                <View style={styles.text}>
                  <BoldText fontSize={16} numberOfLines={1}>
                    {item.peer.name}
                  </BoldText>
                  <RegularText fontSize={14} color={colors.gray} numberOfLines={1}>
                    {messagePreview(item.lastMessage)}
                  </RegularText>
                </View>
                <RegularText fontSize={12} color={colors.gray}>
                  {formatListTime(item.lastMessage?.createdAt ?? item.updatedAt)}
                </RegularText>
              </Pressable>
            </SwipeRow>
          )}
        />
      )}

      <Sheet visible={setup} onClose={() => setSetup(false)} closeLabel={t('common.close')}>
        <BoldText fontSize={18}>{t(hasPhrase ? 'hidden.changePhrase' : 'hidden.setPhrase')}</BoldText>
        <RegularText fontSize={13} color={colors.gray}>
          {t('hidden.phraseHint')}
        </RegularText>
        {[t('hidden.tipSearch'), t('hidden.tipForgot')].map((tip) => (
          <RegularText key={tip} fontSize={13} color={colors.gray}>
            {`\u2022 ${tip}`}
          </RegularText>
        ))}
        {hasPhrase ? (
          <TextField label={t('hidden.currentPhrase')} value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" autoCorrect={false} />
        ) : null}
        <TextField label={t('hidden.newPhrase')} value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" autoCorrect={false} />
        <Button
          title={t('hidden.savePhrase')}
          loading={busy}
          disabled={next.trim().length < 4 || (hasPhrase && current.trim().length === 0)}
          onPress={() => savePhrase(false)}
        />
        {hasPhrase ? (
          <Pressable accessibilityRole="button" disabled={busy || current.trim().length === 0} onPress={() => savePhrase(true)} style={styles.remove}>
            <MediumText fontSize={14} color={current.trim() ? '#E5383B' : colors.gray}>
              {t('hidden.removePhrase')}
            </MediumText>
          </Pressable>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lock: { flex: 1, justifyContent: 'center', gap: 16, paddingBottom: 80 },
  lockIcon: { alignSelf: 'center', width: 64, height: 64, borderRadius: 32, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  list: { flexGrow: 1, paddingBottom: 24 },
  hint: { marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, backgroundColor: colors.black },
  text: { flex: 1, gap: 3 },
  remove: { alignSelf: 'center', paddingVertical: 10, borderRadius: radius.pill },
});

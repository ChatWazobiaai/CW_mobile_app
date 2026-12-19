import { randomUUID } from 'expo-crypto';
import { useRouter } from '@/hooks/useRouter';
import { ChevronRight, Coins, IdCard } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Sheet } from '@/components/ui';
import { useMyProProfile } from '@/hooks/useMyProProfile';
import { usePinGate } from '@/components/credits/PinGate';
import { useCredits } from '@/providers/CreditsProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { useAppDispatch } from '@/store/hooks';
import { codeOf } from '@/store/helpers';
import { messageReceived } from '@/store/slices/messagesSlice';
import { colors, radius } from '@/theme';
import { fontFamily } from '@/theme/typography';
import { cleanCoinInput, formatCoins, MIN_COINS, parseCoins } from '@/utils/coins';
import type { ConversationPeer, ProfileCard } from '@/types/shared';
import { GroupCoinsSheet } from './GroupCoinsSheet';

/** True when the draft ends with the @share command. */
export const hasShareTrigger = (draft: string) => /(^|\s)@share$/i.test(draft);
/** The draft with the trailing @share command removed. */
export const withoutShareTrigger = (draft: string) => draft.replace(/(^|\s)@share$/i, '').trimEnd();

interface ShareMenuProps {
  /** The menu shows while the draft ends with "@share". */
  visible: boolean;
  /** The other person in a one-to-one chat. */
  peerId: string | null;
  /** In a group: its id and everyone in it except me. */
  groupId?: string | null;
  groupMembers?: ConversationPeer[];
  peerName: string;
  /** Removes "@share" from the draft (after a choice, or to dismiss). */
  onDone: () => void;
  onShareProfile: (card: ProfileCard) => void;
}

/** Lets a closing sheet finish before the next one opens (iOS shows one at a time). */
const afterSheetCloses = () => new Promise((resolve) => setTimeout(resolve, 380));

/** The menu that "@share" opens above the message box: send coins or my professional profile. */
export function ShareMenu({ visible, peerId, peerName, groupId = null, groupMembers = [], onDone, onShareProfile }: ShareMenuProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { credits, refresh } = useCredits();
  const { profile } = useMyProProfile();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [amountText, setAmountText] = useState('');
  const [sending, setSending] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const canSendCoins = peerId !== null || (groupId !== null && groupMembers.length > 0);
  const gate = usePinGate();

  useEffect(() => {
    if (visible) refresh();
  }, [refresh, visible]);

  const available = credits?.shareable ?? 0;
  const amount = parseCoins(amountText) ?? 0;
  const amountError =
    amountText === ''
      ? null
      : amount < MIN_COINS
        ? t('shareCredits.amountPositive')
        : amount > available
          ? t('shareCredits.amountTooHigh', { count: available, amount: formatCoins(available) })
          : null;

  const openCredits = () => {
    if (!canSendCoins) return;
    onDone();
    if (!peerId) {
      setGroupOpen(true);
      return;
    }
    setAmountText('');
    setSheetOpen(true);
  };

  const shareProfile = () => {
    onDone();
    // Not set up yet: go and set it up; back in the chat the menu shows it as ready.
    if (!profile) {
      router.push('/pro-profile/edit');
      return;
    }
    onShareProfile({ userId: profile.userId, name: profile.name, handle: profile.handle, title: profile.title, profilePictureUrl: profile.profilePictureUrl });
  };

  const sendCoins = async () => {
    if (!peerId || amountError || !amountText) return;
    setSending(true);
    const messageId = randomUUID();
    try {
      // The amount sheet closes first: iOS shows one sheet at a time, and the PIN may need one.
      setSheetOpen(false);
      await afterSheetCloses();
      const result = await gate.run((pin) => api.transferCredits({ to: peerId, amount, messageId, pin }));
      if (result === null) {
        setSheetOpen(true);
        return;
      }
      // Show the card at once; the live update brings the same message again harmlessly.
      if (result.message) dispatch(messageReceived(result.message));
      refresh();
      toast.show(t('shareCredits.sentMessage', { count: amount, amount: formatCoins(amount), name: peerName }), 'success');
    } catch (error) {
      toast.showError(codeOf(error));
    } finally {
      setSending(false);
    }
  };

  const sendInGroup = async (to: ConversationPeer[], each: number) => {
    if (!groupId || to.length === 0) return;
    setSending(true);
    const messageId = randomUUID();
    try {
      setGroupOpen(false);
      await afterSheetCloses();
      const result = await gate.run((pin) => api.transferCreditsInGroup({ groupId, to: to.map((member) => member._id), amount: each, messageId, pin }));
      if (result === null) {
        setGroupOpen(true);
        return;
      }
      if (result.message) dispatch(messageReceived(result.message));
      refresh();
      toast.show(
        to.length === 1
          ? t('shareCredits.sentMessage', { count: each, amount: formatCoins(each), name: to[0]!.name })
          : t('groupCoins.sent', { count: to.length, amount: formatCoins(each) }),
        'success',
      );
    } catch (error) {
      toast.showError(codeOf(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {visible ? (
        <View style={styles.menu} accessibilityRole="menu">
          <Pressable
            accessibilityRole="menuitem"
            accessibilityState={{ disabled: !canSendCoins }}
            disabled={!canSendCoins}
            onPress={openCredits}
            style={({ pressed }) => [styles.item, { opacity: !canSendCoins ? 0.45 : pressed ? 0.7 : 1 }]}
          >
            <View style={styles.icon}>
              <Coins size={18} color={colors.white} />
            </View>
            <View style={styles.flex}>
              <MediumText fontSize={15} color={colors.black}>
                {t('shareMenu.credits')}
                <RegularText fontSize={13} color={colors.gray}>
                  {`  •  ${t('shareMenu.balance', { count: available, amount: formatCoins(available) })}`}
                </RegularText>
              </MediumText>
              {groupId ? (
                <RegularText fontSize={12} color={colors.gray}>
                  {t('groupCoins.menuHint')}
                </RegularText>
              ) : null}
            </View>
            <ChevronRight size={18} color={colors.gray} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            accessibilityRole="menuitem"
            accessibilityHint={profile ? undefined : t('shareMenu.profileSetupHint')}
            onPress={shareProfile}
            style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={[styles.icon, profile ? null : styles.iconOff]}>
              <IdCard size={18} color={profile ? colors.white : colors.gray} />
            </View>
            <View style={styles.flex}>
              <MediumText fontSize={15} color={profile ? colors.black : colors.gray}>
                {t('shareMenu.myProfile')}
              </MediumText>
              <RegularText fontSize={12} color={colors.gray}>
                {profile ? profile.title : t('shareMenu.profileNotSetUp')}
              </RegularText>
            </View>
            <ChevronRight size={18} color={colors.gray} />
          </Pressable>
        </View>
      ) : null}

      <Sheet visible={sheetOpen} onClose={() => setSheetOpen(false)} closeLabel={t('common.close')}>
        <View style={styles.sheet}>
          <BoldText fontSize={18}>{t('shareCredits.sendTo', { name: peerName })}</BoldText>
          <RegularText fontSize={13} color={colors.gray}>
            {t('shareMenu.balance', { count: available, amount: formatCoins(available) })}
          </RegularText>
          <View style={styles.amountRow}>
            <TextInput
              value={amountText}
              onChangeText={(text) => setAmountText(cleanCoinInput(text))}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.gray}
              style={styles.amountInput}
              accessibilityLabel={t('shareCredits.amount')}
              maxLength={7}
              autoFocus
            />
            <BoldText fontSize={20} color={colors.gray}>
              CWC
            </BoldText>
          </View>
          {amountError ? (
            <RegularText fontSize={13} color={colors.white} accessibilityLiveRegion="polite">
              {amountError}
            </RegularText>
          ) : null}
          <Button title={t('shareCredits.send')} icon={<Coins size={18} color={colors.black} />} onPress={() => void sendCoins()} loading={sending} disabled={!amountText || amountError !== null} />
        </View>
      </Sheet>
      <GroupCoinsSheet
        visible={groupOpen}
        onClose={() => setGroupOpen(false)}
        members={groupMembers}
        available={available}
        sending={sending}
        onSend={(to, each) => void sendInGroup(to, each)}
      />
      {gate.element}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  menu: { backgroundColor: colors.pureWhite, borderRadius: radius.lg, marginHorizontal: 12, marginBottom: 8, paddingVertical: 4, borderWidth: 1, borderColor: '#00000014' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' },
  iconOff: { backgroundColor: '#0000000F' },
  divider: { height: 1, backgroundColor: '#0000000F', marginLeft: 60 },
  sheet: { gap: 12 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountInput: { flex: 1, color: colors.white, fontSize: 40, fontFamily: fontFamily.bold, paddingVertical: 4 },
});

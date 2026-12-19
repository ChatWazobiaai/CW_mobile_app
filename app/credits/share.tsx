import { useRouter } from '@/hooks/useRouter';
import { AtSign, CheckCircle2, Coins, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Avatar, BoldText, Button, KeyboardScreen, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { usePinGate } from '@/components/credits/PinGate';
import { useCredits } from '@/providers/CreditsProvider';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { useAppSelector } from '@/store/hooks';
import { codeOf } from '@/store/helpers';
import { colors, radius } from '@/theme';
import { cleanCoinInput, formatCoins, MIN_COINS, parseCoins } from '@/utils/coins';
import { fontFamily } from '@/theme/typography';

interface Recipient {
  /** A user id, @username or phone number: whatever the server can find them by. */
  to: string;
  userId: string | null;
  name: string;
  detail: string;
  picture: string | null;
}

/** Lets a closing sheet finish before the next one opens (iOS shows one at a time). */
const afterSheetCloses = () => new Promise((resolve) => setTimeout(resolve, 380));

/** Send ChatWazobia Coins (CWC) to a contact, an @username or a phone number. */
export default function ShareCreditsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const { credits, refresh } = useCredits();
  const me = useAppSelector((state) => state.user.user);
  const contacts = useAppSelector((state) => state.contacts.items);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Recipient[]>([]);
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [amountText, setAmountText] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ amount: number; name: string } | null>(null);
  const gate = usePinGate();

  useEffect(() => refresh(), [refresh]);

  const term = query.trim().replace(/^@/, '').toLowerCase();

  // Contacts on ChatWazobia whose name or number matches what is typed.
  const fromContacts = useMemo<Recipient[]>(() => {
    const onApp = contacts.filter((contact) => contact.contactUserId && contact.contactUserId !== me?._id);
    const list = term
      ? onApp.filter((contact) => contact.contactName.toLowerCase().includes(term) || contact.phoneNumber.replace(/\s/g, '').includes(term))
      : onApp;
    return list.slice(0, 30).map((contact) => ({
      to: contact.contactUserId!,
      userId: contact.contactUserId,
      name: contact.contactName,
      detail: contact.phoneNumber,
      picture: contact.contactImage,
    }));
  }, [contacts, me?._id, term]);

  // People found on the server by @username or exact phone number.
  useEffect(() => {
    const q = query.trim();
    if (q.replace(/^@/, '').length < 2) {
      setFound([]);
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(() => {
      api
        .lookupUsers(q)
        .then((users) => {
          if (!alive) return;
          setFound(
            users.map((user) => ({ to: user._id, userId: user._id, name: user.name, detail: user.handle ? `@${user.handle}` : '', picture: user.profilePictureUrl })),
          );
        })
        .catch(() => alive && setFound([]));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);

  const options = useMemo(() => {
    const seen = new Set<string>();
    return [...found, ...fromContacts].filter((option) => {
      const key = option.userId ?? option.to;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [found, fromContacts]);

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
  const canSend = recipient !== null && amountText !== '' && amountError === null && !sending;

  const send = () => {
    if (!recipient || !canSend) return;
    dialog.confirm({
      title: t('shareCredits.confirmTitle'),
      message: t('shareCredits.confirmMessage', { count: amount, amount: formatCoins(amount), name: recipient.name }),
      confirmLabel: t('shareCredits.send'),
      onConfirm: () => {
        void (async () => {
          setSending(true);
          try {
            await afterSheetCloses();
            // Face ID / fingerprint or the PIN, when a transfer PIN is set.
            const done = await gate.run((pin) => api.transferCredits({ to: recipient.to, amount, pin }));
            if (done === null) return;
            setSent({ amount, name: recipient.name });
            refresh();
          } catch (error) {
            toast.showError(codeOf(error));
          } finally {
            setSending(false);
          }
        })();
      },
    });
  };

  if (sent) {
    return (
      <Screen>
        <ScreenHeader title={t('shareCredits.title')} />
        <View style={styles.done}>
          <CheckCircle2 size={56} color={colors.switchOn} />
          <BoldText fontSize={24} center>
            {t('shareCredits.sentTitle', { count: sent.amount, amount: formatCoins(sent.amount) })}
          </BoldText>
          <RegularText center color={colors.gray}>
            {t('shareCredits.sentMessage', { count: sent.amount, amount: formatCoins(sent.amount), name: sent.name })}
          </RegularText>
          <Button title={t('common.done')} onPress={() => router.back()} style={styles.doneButton} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={t('shareCredits.title')} />
      <KeyboardScreen>
        <View style={styles.body}>
          <View style={styles.balance}>
            <Coins size={22} color={colors.white} />
            <View style={styles.flex}>
              <RegularText fontSize={13} color={colors.gray}>
                {t('shareCredits.available')}
              </RegularText>
              <BoldText fontSize={26}>{t('shareCredits.cwc', { count: available, amount: formatCoins(available) })}</BoldText>
            </View>
            {credits ? (
              <RegularText fontSize={12} color={colors.gray} style={styles.limit}>
                {t('shareCredits.dailyLimit', { count: credits.dailySendLimit, amount: formatCoins(credits.dailySendLimit) })}
              </RegularText>
            ) : null}
          </View>

          {recipient ? (
            <View style={styles.chosen}>
              <Avatar uri={recipient.picture} name={recipient.name} size={40} />
              <View style={styles.flex}>
                <MediumText fontSize={16}>{recipient.name}</MediumText>
                {recipient.detail ? (
                  <RegularText fontSize={13} color={colors.gray}>
                    {recipient.detail}
                  </RegularText>
                ) : null}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={t('shareCredits.changeRecipient')} hitSlop={8} onPress={() => setRecipient(null)}>
                <X size={20} color={colors.white} />
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.search}>
                <AtSign size={18} color={colors.gray} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('shareCredits.searchPlaceholder')}
                  placeholderTextColor={colors.gray}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.searchInput}
                  accessibilityLabel={t('shareCredits.recipient')}
                  returnKeyType="next"
                  onSubmitEditing={() => {
                    // Typed a full @username or number that is not listed: try it as is.
                    const q = query.trim();
                    if (q.length >= 3 && options.length === 0) setRecipient({ to: q, userId: null, name: q, detail: '', picture: null });
                  }}
                />
              </View>
              {/* A plain list (at most 30 rows) so the page scrolls as one with the keyboard open. */}
              <View>
                {options.length === 0 ? (
                  <RegularText fontSize={13} color={colors.gray} style={styles.empty}>
                    {term ? t('shareCredits.noMatch') : t('shareCredits.noContacts')}
                  </RegularText>
                ) : (
                  options.map((item) => (
                    <Pressable
                      key={item.userId ?? item.to}
                      accessibilityRole="button"
                      onPress={() => setRecipient(item)}
                      style={({ pressed }) => [styles.option, { opacity: pressed ? 0.7 : 1 }]}
                    >
                      <Avatar uri={item.picture} name={item.name} size={36} />
                      <View style={styles.flex}>
                        <MediumText fontSize={15} numberOfLines={1}>
                          {item.name}
                        </MediumText>
                        {item.detail ? (
                          <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
                            {item.detail}
                          </RegularText>
                        ) : null}
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            </>
          )}

          {recipient ? (
            <View style={styles.amountBox}>
              <RegularText fontSize={13} color={colors.gray}>
                {t('shareCredits.amount')}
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
              <Button title={t('shareCredits.send')} onPress={send} loading={sending} disabled={!canSend} />
            </View>
          ) : null}
        </View>
      </KeyboardScreen>
      {gate.element}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 16, paddingTop: 16, flex: 1 },
  balance: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16 },
  limit: { maxWidth: 110, textAlign: 'right' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.gray65, borderRadius: radius.md, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: colors.white, fontSize: 16, paddingVertical: 12, fontFamily: fontFamily.medium },
  empty: { paddingVertical: 16, textAlign: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.gray65, borderRadius: radius.md, padding: 12 },
  amountBox: { gap: 10 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountInput: { flex: 1, color: colors.white, fontSize: 40, fontFamily: fontFamily.bold, paddingVertical: 4 },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  doneButton: { alignSelf: 'stretch', marginTop: 12 },
});

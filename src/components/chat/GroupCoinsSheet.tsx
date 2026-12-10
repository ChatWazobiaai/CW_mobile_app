import { Check, Coins, Search, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Avatar, BoldText, Button, MediumText, RegularText, Sheet } from '@/components/ui';
import { colors, radius } from '@/theme';
import { fontFamily } from '@/theme/typography';
import type { ConversationPeer } from '@/types/shared';
import { cleanCoinInput, formatCoins, MIN_COINS, parseCoins } from '@/utils/coins';

interface GroupCoinsSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Everyone in the group except me. */
  members: ConversationPeer[];
  /** What I can send right now. */
  available: number;
  sending: boolean;
  onSend: (to: ConversationPeer[], amountEach: number) => void;
}

/** Coins in a group: pick everyone or some members (with search); each chosen person gets the same amount. */
export function GroupCoinsSheet({ visible, onClose, members, available, sending, onSend }: GroupCoinsSheetProps) {
  const { t } = useTranslation();
  const [amountText, setAmountText] = useState('');
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Set<string>>(() => new Set());

  // Each time it opens: everyone chosen, nothing typed.
  useEffect(() => {
    if (!visible) return;
    setAmountText('');
    setQuery('');
    setChosen(new Set(members.map((member) => member._id)));
    // Only on opening; later member changes keep the current choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return members;
    return members.filter((member) => member.name.toLowerCase().includes(needle) || member.phoneNumber.replace(/\s/g, '').includes(needle.replace(/\s/g, '')));
  }, [members, query]);

  const picked = members.filter((member) => chosen.has(member._id));
  const everyone = members.length > 0 && picked.length === members.length;
  const each = parseCoins(amountText) ?? 0;
  const total = Math.round(each * picked.length * 100) / 100;
  const error =
    amountText === ''
      ? null
      : each < MIN_COINS
        ? t('shareCredits.amountPositive')
        : total > available
          ? t('shareCredits.amountTooHigh', { count: available, amount: formatCoins(available) })
          : null;

  const toggle = (id: string) =>
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Sheet visible={visible} onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.body}>
        <BoldText fontSize={18}>{t('groupCoins.title')}</BoldText>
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
            accessibilityLabel={t('groupCoins.each')}
            maxLength={7}
          />
          <BoldText fontSize={18} color={colors.gray}>
            {t('groupCoins.cwcEach')}
          </BoldText>
        </View>

        <View style={styles.search}>
          <Search size={16} color={colors.gray} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('groupCoins.search')}
            placeholderTextColor={colors.gray}
            style={styles.searchInput}
            accessibilityLabel={t('groupCoins.search')}
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>

        <ScrollView style={styles.list} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {query.trim() === '' ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: everyone }}
              onPress={() => setChosen(everyone ? new Set() : new Set(members.map((member) => member._id)))}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.everyoneIcon}>
                <Users size={20} color={colors.white} />
              </View>
              <MediumText fontSize={15} style={styles.flex}>
                {t('groupCoins.everyone', { count: members.length })}
              </MediumText>
              <Tick on={everyone} />
            </Pressable>
          ) : null}
          {shown.map((member) => (
            <Pressable
              key={member._id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: chosen.has(member._id) }}
              accessibilityLabel={member.name}
              onPress={() => toggle(member._id)}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Avatar uri={member.profilePictureUrl} name={member.name} size={40} />
              <MediumText fontSize={15} numberOfLines={1} style={styles.flex}>
                {member.name}
              </MediumText>
              <Tick on={chosen.has(member._id)} />
            </Pressable>
          ))}
          {shown.length === 0 ? (
            <RegularText fontSize={13} color={colors.gray} center style={styles.empty}>
              {t('groupCoins.noMatch')}
            </RegularText>
          ) : null}
        </ScrollView>

        {error ? (
          <RegularText fontSize={13} color={colors.white} accessibilityLiveRegion="polite">
            {error}
          </RegularText>
        ) : picked.length === 0 ? (
          <RegularText fontSize={13} color={colors.gray}>
            {t('groupCoins.pickSomeone')}
          </RegularText>
        ) : each > 0 ? (
          <RegularText fontSize={13} color={colors.gray}>
            {t('groupCoins.total', { count: picked.length, amount: formatCoins(total) })}
          </RegularText>
        ) : null}

        <Button
          title={t('shareCredits.send')}
          icon={<Coins size={18} color={colors.black} />}
          onPress={() => onSend(picked, each)}
          loading={sending}
          disabled={!amountText || error !== null || picked.length === 0}
        />
      </View>
    </Sheet>
  );
}

function Tick({ on }: { on: boolean }) {
  return <View style={[styles.tick, on ? styles.tickOn : null]}>{on ? <Check size={14} color={colors.black} /> : null}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 12 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountInput: { flex: 1, color: colors.white, fontSize: 36, fontFamily: fontFamily.bold, paddingVertical: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: colors.white, fontFamily: fontFamily.regular, fontSize: 15, paddingVertical: 10 },
  list: { maxHeight: 260 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  everyoneIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.gray65, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.pureWhite, borderColor: colors.pureWhite },
  empty: { paddingVertical: 16 },
});

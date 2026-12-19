import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Check, Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { MAX_ACCOUNTS, listOtherAccounts } from '@/services/tokenStorage';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addAccount, switchAccount } from '@/store/slices/userSlice';
import { colors, radius } from '@/theme';
import type { User } from '@/types/shared';

/** Every account signed in on this phone: switch between them or sign in to another. */
export default function AccountsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const me = useAppSelector((state) => state.user.user);
  const [others, setOthers] = useState<User[]>([]);

  useFocusEffect(
    useCallback(() => {
      void listOtherAccounts().then(setOthers);
    }, []),
  );

  // Leave every screen of the old account first; the splash opens the new one once it's loaded.
  const restart = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };
  const open = (userId: string) => {
    restart();
    void dispatch(switchAccount(userId));
  };
  const add = () => {
    restart();
    void dispatch(addAccount());
  };

  const full = others.length + 1 >= MAX_ACCOUNTS;

  return (
    <Screen>
      <ScreenHeader title={t('accounts.title')} />
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.card}>
          {me ? (
            <View style={styles.row}>
              <Avatar uri={me.profilePictureUrl} name={me.username || me.phoneNumber} size={44} />
              <View style={styles.flex}>
                <MediumText fontSize={16} numberOfLines={1}>
                  {me.username || me.phoneNumber}
                </MediumText>
                <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                  {t('accounts.inUse')}
                </RegularText>
              </View>
              <View style={styles.tick}>
                <Check size={16} color={colors.black} strokeWidth={3} />
              </View>
            </View>
          ) : null}
          {others.map((user) => (
            <Pressable
              key={user._id}
              accessibilityRole="button"
              accessibilityLabel={t('accounts.switchTo', { name: user.username || user.phoneNumber })}
              onPress={() => open(user._id)}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Avatar uri={user.profilePictureUrl} name={user.username || user.phoneNumber} size={44} />
              <View style={styles.flex}>
                <MediumText fontSize={16} numberOfLines={1}>
                  {user.username || user.phoneNumber}
                </MediumText>
                <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                  {user.phoneNumber}
                </RegularText>
              </View>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('accounts.add')}
            disabled={full}
            onPress={add}
            style={({ pressed }) => [styles.row, { opacity: full ? 0.4 : pressed ? 0.7 : 1 }]}
          >
            <View style={styles.plus}>
              <Plus size={20} color={colors.white} />
            </View>
            <MediumText fontSize={16} style={styles.flex}>
              {t('accounts.add')}
            </MediumText>
          </Pressable>
        </View>
        <RegularText fontSize={13} color={colors.gray} style={styles.note}>
          {full ? t('accounts.max', { count: MAX_ACCOUNTS }) : t('accounts.note')}
        </RegularText>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  flex: { flex: 1 },
  tick: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cardStrong, alignItems: 'center', justifyContent: 'center' },
  note: { paddingHorizontal: 4, lineHeight: 19 },
});

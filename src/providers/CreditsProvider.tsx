import { useRouter } from '@/hooks/useRouter';
import { Coins, Crown } from 'lucide-react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BoldText, Button, RegularText, Sheet } from '@/components/ui';
import { api } from '@/services/api';
import { onCreditsExhausted } from '@/services/creditEvents';
import { getSocket } from '@/services/socket';
import { useAppSelector } from '@/store/hooks';
import { colors } from '@/theme';
import type { CreditBalance } from '@/types/shared';
import { formatClock } from '@/utils/time';

interface CreditsValue {
  /** Today's credits as last reported by the server; null until known. */
  credits: CreditBalance | null;
  refresh: () => void;
}

const CreditsContext = createContext<CreditsValue | null>(null);

/**
 * Keeps the day's credit balance in step with the server and, whenever a paid feature is refused
 * for lack of credits, offers the plans in a bottom sheet.
 */
export function CreditsProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  const [credits, setCredits] = useState<CreditBalance | null>(null);
  const [outOfCredits, setOutOfCredits] = useState(false);

  const refresh = useCallback(() => {
    api.getCredits().then(setCredits).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!userId) {
      setCredits(null);
      return undefined;
    }
    const socket = getSocket();
    socket.on('connect', refresh);
    socket.on('credits:update', setCredits);
    if (socket.connected) refresh();
    return () => {
      socket.off('connect', refresh);
      socket.off('credits:update', setCredits);
    };
  }, [userId, refresh]);

  // The balance refills at midnight in Lagos: fetch the new one when that moment passes.
  useEffect(() => {
    if (!credits) return undefined;
    const wait = new Date(credits.resetsAt).getTime() - Date.now() + 2000;
    if (wait <= 0 || wait > 25 * 60 * 60 * 1000) return undefined;
    const timer = setTimeout(refresh, wait);
    return () => clearTimeout(timer);
  }, [credits, refresh]);

  useEffect(() => onCreditsExhausted(() => setOutOfCredits(true)), []);

  const value = useMemo(() => ({ credits, refresh }), [credits, refresh]);
  const close = () => setOutOfCredits(false);

  return (
    <CreditsContext.Provider value={value}>
      {children}
      <Sheet visible={outOfCredits} onClose={close} closeLabel={t('common.close')}>
        <View style={styles.badge}>
          <Coins size={26} color={colors.black} />
        </View>
        <BoldText fontSize={21} style={styles.center}>
          {t('credits.outTitle')}
        </BoldText>
        <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
          {t('credits.outBody', { time: credits ? formatClock(credits.resetsAt) : '00:00' })}
        </RegularText>
        <Button
          title={t('credits.seePlans')}
          variant="primary"
          icon={<Crown size={18} color={colors.black} />}
          onPress={() => {
            close();
            router.push('/pricing');
          }}
        />
        <Button title={t('credits.waitTillMidnight')} variant="outline" onPress={close} />
      </Sheet>
    </CreditsContext.Provider>
  );
}

export function useCredits(): CreditsValue {
  const context = useContext(CreditsContext);
  if (!context) throw new Error('useCredits must be used inside CreditsProvider');
  return context;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.pureWhite,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  center: { textAlign: 'center' },
});

import { Check, Clock, Coins, Crown, Gem, Rocket, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useRouter } from '@/hooks/useRouter';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { formatDay } from '@/utils/time';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BoldText, Button, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { useCredits } from '@/providers/CreditsProvider';
import { colors, radius } from '@/theme';
import type { CreditAction, CreditPlan } from '@/types/shared';
import { formatClock } from '@/utils/time';

interface Plan {
  key: CreditPlan;
  icon: LucideIcon;
  price: string;
  /** Daily credits; null is unlimited. */
  daily: number | null;
  perks: string[];
  featured?: boolean;
}

const PLANS: Plan[] = [
  { key: 'free', icon: Rocket, price: '₦0', daily: 50, perks: ['free1', 'free2', 'free3'] },
  { key: 'plus', icon: Gem, price: '₦2,500', daily: 250, perks: ['plus1', 'plus2', 'plus3', 'plus4'], featured: true },
  // Sold as unlimited, with a fair-use limit of 2,500 credits a day.
  { key: 'vip', icon: Crown, price: '₦9,999', daily: null, perks: ['vip1', 'vip2', 'vip3', 'vip4'] },
];

const ACTIONS: CreditAction[] = ['translate', 'captions', 'assistant', 'studio'];

export default function PricingScreen() {
  const { t } = useTranslation();
  const { credits } = useCredits();
  const [comingSoon, setComingSoon] = useState<Plan | null>(null);
  const [starting, setStarting] = useState<CreditPlan | null>(null);
  const router = useRouter();
  const dialog = useDialog();
  const toast = useToast();
  const { refresh } = useCredits();

  const subscribe = async (plan: Plan) => {
    if (plan.key === 'free' || starting) return;
    if (!credits?.billing) {
      setComingSoon(plan);
      return;
    }
    setStarting(plan.key);
    try {
      const checkout = await api.billingCheckout(plan.key);
      router.push({ pathname: '/checkout', params: checkout });
    } catch (error) {
      toast.showError(toApiError(error).code);
    }
    setStarting(null);
  };

  const cancelRenewal = () =>
    dialog.confirm({
      title: t('billing.cancelTitle'),
      message: t('billing.cancelBody', { date: credits?.planUntil ? formatDay(credits.planUntil) : '' }),
      confirmLabel: t('billing.cancelConfirm'),
      onConfirm: () => {
        api
          .billingCancel()
          .then(() => {
            refresh();
            toast.show(t('billing.cancelled'), 'success');
          })
          .catch((error: unknown) => toast.showError(toApiError(error).code));
      },
    });
  const current = credits?.plan ?? 'free';
  const unlimited = credits !== null && credits.balance === null;
  const fraction = credits?.balance != null && credits.allowance ? credits.balance / credits.allowance : 0;

  return (
    <Screen>
      <ScreenHeader title={t('credits.pricingTitle')} subtitle={t('credits.pricingSubtitle')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.balance}>
          <View style={styles.balanceRow}>
            <Coins size={20} color={colors.white} />
            <MediumText fontSize={14} color={colors.gray} style={styles.flex}>
              {t('credits.today')}
            </MediumText>
            <BoldText fontSize={20}>
              {credits === null ? '–' : unlimited ? t('credits.unlimited') : `${credits.balance} / ${credits.allowance}`}
            </BoldText>
          </View>
          {unlimited ? null : <ProgressBar progress={fraction} height={6} trackColor={colors.cardStrong} />}
          <View style={styles.balanceRow}>
            <Clock size={14} color={colors.gray} />
            <RegularText fontSize={13} color={colors.gray}>
              {t('credits.refills', { time: credits ? formatClock(credits.resetsAt) : '00:00' })}
            </RegularText>
          </View>
        </View>

        <View style={styles.costs}>
          <MediumText fontSize={13} color={colors.gray}>
            {t('credits.whatCosts').toUpperCase()}
          </MediumText>
          {ACTIONS.map((action) => (
            <View key={action} style={styles.costRow}>
              <RegularText fontSize={15} style={styles.flex}>
                {t(`credits.action.${action}`)}
              </RegularText>
              <MediumText fontSize={15} color={colors.grayLight}>
                {t('credits.cost', { count: credits?.costs[action] ?? 0 })}
              </MediumText>
            </View>
          ))}
          <RegularText fontSize={13} color={colors.gray}>
            {t('credits.alwaysFree')}
          </RegularText>
        </View>

        {PLANS.map((plan) => {
          const Icon = plan.icon;
          const mine = plan.key === current;
          return (
            <View key={plan.key} style={[styles.plan, plan.featured ? styles.featured : null]}>
              <View style={styles.planHead}>
                <View style={styles.planIcon}>
                  <Icon size={20} color={colors.black} />
                </View>
                <View style={styles.flex}>
                  <BoldText fontSize={18}>{t(`credits.plan.${plan.key}`)}</BoldText>
                  <RegularText fontSize={13} color={colors.gray}>
                    {plan.daily === null ? t('billing.fairUse') : t('credits.daily', { count: plan.daily })}
                  </RegularText>
                </View>
                {plan.featured ? (
                  <View style={styles.tag}>
                    <MediumText fontSize={11} color={colors.black}>
                      {t('credits.popular')}
                    </MediumText>
                  </View>
                ) : null}
              </View>
              <View style={styles.priceRow}>
                <BoldText fontSize={34}>{plan.price}</BoldText>
                <RegularText fontSize={14} color={colors.gray}>
                  {t('credits.perMonth')}
                </RegularText>
              </View>
              <View style={styles.perks}>
                {plan.perks.map((perk) => (
                  <View key={perk} style={styles.perk}>
                    <Check size={16} color={colors.white} />
                    <RegularText fontSize={14} color={colors.grayLight} style={styles.flex}>
                      {t(`credits.perk.${perk}`)}
                    </RegularText>
                  </View>
                ))}
              </View>
              {mine && plan.key !== 'free' && credits?.planUntil ? (
                <RegularText fontSize={13} color={colors.gray}>
                  {t(credits.renewing ? 'billing.renewsOn' : 'billing.endsOn', { date: formatDay(credits.planUntil) })}
                </RegularText>
              ) : null}
              {mine ? (
                <>
                  <Button title={t('credits.currentPlan')} variant="outline" disabled onPress={() => undefined} />
                  {plan.key !== 'free' && credits?.renewing ? (
                    <Button title={t('billing.cancelRenewal')} variant="outline" onPress={cancelRenewal} />
                  ) : null}
                </>
              ) : plan.key === 'free' ? null : (
                <Button
                  title={starting === plan.key ? t('billing.starting') : t('credits.subscribe')}
                  variant={plan.featured ? 'primary' : 'light'}
                  disabled={starting !== null}
                  onPress={() => void subscribe(plan)}
                />
              )}
            </View>
          );
        })}
      </ScrollView>

      <Sheet visible={comingSoon !== null} onClose={() => setComingSoon(null)} closeLabel={t('common.close')}>
        <View style={styles.soonIcon}>
          <Clock size={26} color={colors.black} />
        </View>
        <BoldText fontSize={21} style={styles.center}>
          {t('credits.comingSoonTitle')}
        </BoldText>
        <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
          {t('credits.comingSoonBody', { plan: comingSoon ? t(`credits.plan.${comingSoon.key}`) : '' })}
        </RegularText>
        <Button title={t('credits.gotIt')} onPress={() => setComingSoon(null)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  body: { gap: 14, paddingBottom: 32 },
  balance: { borderRadius: radius.lg, backgroundColor: colors.card, padding: 16, gap: 12 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  costs: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  costRow: { flexDirection: 'row', alignItems: 'center' },
  plan: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 14 },
  featured: { borderColor: colors.pureWhite, borderWidth: 1.5 },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.pureWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: { backgroundColor: colors.pureWhite, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  perks: { gap: 8 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  soonIcon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.pureWhite,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
});

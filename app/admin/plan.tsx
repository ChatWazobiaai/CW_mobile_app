import { Minus, Plus, Sparkles } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Chips, RoutePicker } from '@/components/admin/AdminParts';
import { BoldText, Button, KeyboardScreen, MediumText, RegularText, Screen, ScreenHeader, TextField } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { colors, radius } from '@/theme';
import type { PlanSlot } from '@/types/shared';

const MAX_PER_DAY = 6;
const MODES: PlanSlot['mode'][] = ['auto', 'custom'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Times spread between 9:00 and 20:00, like the server suggests. */
function spreadTimes(count: number): string[] {
  if (count <= 0) return [];
  if (count === 1) return ['18:00'];
  return Array.from({ length: count }, (_, index) => {
    const minutes = Math.round(540 + (660 * index) / (count - 1));
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  });
}

const autoSlot = (time: string): PlanSlot => ({ time, mode: 'auto', title: '', body: '', route: '/games' });

/** How many pushes go out each day, when, and what they say: written by hand or game invitations. */
export default function AdminPlanScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [timezone, setTimezone] = useState('Africa/Lagos');
  const [slots, setSlots] = useState<PlanSlot[]>([]);
  const [theme, setTheme] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .adminPlan()
      .then((plan) => {
        setEnabled(plan.enabled);
        setTimezone(plan.timezone);
        setSlots(plan.slots);
        setLoaded(true);
      })
      .catch((caught: unknown) => toast.showError(codeOf(caught)));
  }, [toast]);

  // Changing the count keeps the pushes already set up and re-spreads only the new times.
  const setCount = (count: number) => {
    const times = spreadTimes(count);
    setSlots((current) => (count <= current.length ? current.slice(0, count) : [...current, ...times.slice(current.length).map(autoSlot)]));
  };

  const update = (index: number, change: Partial<PlanSlot>) => setSlots((current) => current.map((slot, at) => (at === index ? { ...slot, ...change } : slot)));

  const draft = async () => {
    if (slots.length === 0) return;
    setDrafting(true);
    try {
      const drafts = await api.adminDraft(slots.length, theme.trim());
      // Drafts fill each push as written text, keeping the times already chosen.
      setSlots((current) => current.map((slot, index) => (drafts[index] ? { ...slot, mode: 'custom', title: drafts[index].title, body: drafts[index].body, route: drafts[index].route } : slot)));
      toast.show(t('admin.drafted'), 'success');
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setDrafting(false);
    }
  };

  const invalid = slots.some((slot) => !TIME.test(slot.time) || (slot.mode === 'custom' && (!slot.title.trim() || !slot.body.trim())));

  const save = async () => {
    setSaving(true);
    try {
      const plan = await api.adminSavePlan({ enabled, slots });
      setSlots(plan.slots);
      toast.show(t('admin.planSaved'), 'success');
    } catch (caught) {
      toast.showError(codeOf(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('admin.plan')} />
      <KeyboardScreen>
        <View style={styles.form}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <MediumText fontSize={16}>{t('admin.planOn')}</MediumText>
              <RegularText fontSize={13} color={colors.gray}>
                {t('admin.planOnHint', { zone: timezone })}
              </RegularText>
            </View>
            <Switch value={enabled} onValueChange={setEnabled} disabled={!loaded} trackColor={{ true: colors.switchOn, false: colors.gray65 }} ios_backgroundColor={colors.gray65} thumbColor={colors.pureWhite} />
          </View>

          <View style={styles.row}>
            <View style={styles.flex}>
              <MediumText fontSize={16}>{t('admin.perDay')}</MediumText>
              <RegularText fontSize={13} color={colors.gray}>
                {t('admin.perDayHint', { max: MAX_PER_DAY })}
              </RegularText>
            </View>
            <View style={styles.stepper}>
              <Pressable accessibilityRole="button" accessibilityLabel={t('admin.fewer')} disabled={slots.length === 0} onPress={() => setCount(slots.length - 1)} style={({ pressed }) => [styles.step, { opacity: slots.length === 0 ? 0.3 : pressed ? 0.6 : 1 }]}>
                <Minus size={18} color={colors.white} />
              </Pressable>
              <BoldText fontSize={18}>{slots.length}</BoldText>
              <Pressable accessibilityRole="button" accessibilityLabel={t('admin.more')} disabled={slots.length >= MAX_PER_DAY} onPress={() => setCount(slots.length + 1)} style={({ pressed }) => [styles.step, { opacity: slots.length >= MAX_PER_DAY ? 0.3 : pressed ? 0.6 : 1 }]}>
                <Plus size={18} color={colors.white} />
              </Pressable>
            </View>
          </View>

          {slots.length > 0 ? (
            <View style={styles.card}>
              <MediumText fontSize={15}>{t('admin.draftTitle')}</MediumText>
              <RegularText fontSize={13} color={colors.gray}>
                {t('admin.draftHint')}
              </RegularText>
              <TextField label={t('admin.theme')} value={theme} onChangeText={setTheme} maxLength={200} placeholder={t('admin.themeExample')} />
              <Button title={t('admin.draft', { count: slots.length })} variant="outline" icon={<Sparkles size={18} color={colors.white} />} onPress={() => void draft()} loading={drafting} />
            </View>
          ) : null}

          {slots.map((slot, index) => (
            <View key={slot.slotId ?? `new-${index}`} style={styles.card}>
              <View style={styles.row}>
                <BoldText fontSize={15} style={styles.flex}>
                  {t('admin.pushNumber', { number: index + 1 })}
                </BoldText>
                <View style={styles.time}>
                  <TextField label={t('admin.time')} value={slot.time} onChangeText={(time) => update(index, { time: time.replace(/[^\d:]/g, '').slice(0, 5) })} keyboardType="numbers-and-punctuation" maxLength={5} error={TIME.test(slot.time) ? null : t('admin.timeFormat')} />
                </View>
              </View>
              <Chips options={MODES} value={slot.mode} onChange={(mode) => update(index, { mode })} label={(mode) => t(mode === 'auto' ? 'admin.modeAuto' : 'admin.modeCustom')} />
              {slot.mode === 'auto' ? (
                <RegularText fontSize={13} color={colors.gray}>
                  {t('admin.autoHint')}
                </RegularText>
              ) : (
                <>
                  <TextField label={t('admin.pushTitle')} value={slot.title} onChangeText={(title) => update(index, { title })} maxLength={60} />
                  <TextField label={t('admin.pushBody')} value={slot.body} onChangeText={(body) => update(index, { body })} maxLength={180} multiline />
                  <MediumText fontSize={13} color={colors.gray}>
                    {t('admin.opens')}
                  </MediumText>
                  <RoutePicker value={slot.route} onChange={(route) => update(index, { route })} />
                </>
              )}
            </View>
          ))}

          <Button title={t('admin.savePlan')} onPress={() => void save()} disabled={!loaded || invalid} loading={saving} />
        </View>
      </KeyboardScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, paddingVertical: 12, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  step: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.gray65, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 12 },
  time: { width: 110 },
});

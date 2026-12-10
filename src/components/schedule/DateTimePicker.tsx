import { ChevronLeft, ChevronRight, Moon, Sun, Sunrise, Sunset, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { BoldText, MediumText } from '@/components/ui';
import { colors, radius } from '@/theme';
import { formatClock } from '@/utils/time';

const STEP_MINUTES = 15;
const DAYS_AHEAD = 365;
/** A slot must be at least this far ahead to be offered. */
const SLACK_MS = 60_000;

type Part = 'morning' | 'afternoon' | 'evening' | 'night';
/** Hour ranges of each part of the day; night covers both ends of the calendar day. */
interface DayPart {
  key: Part;
  ranges: [number, number][];
  icon: LucideIcon;
}
const MORNING: DayPart = { key: 'morning', ranges: [[6, 12]], icon: Sunrise };
const PARTS: DayPart[] = [
  MORNING,
  { key: 'afternoon', ranges: [[12, 17]], icon: Sun },
  { key: 'evening', ranges: [[17, 21]], icon: Sunset },
  { key: 'night', ranges: [[0, 6], [21, 24]], icon: Moon },
];

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Quarter-hour slots on `day` within a part of the day, skipping times already gone. */
function slotsFor(day: Date, part: DayPart): Date[] {
  const now = Date.now();
  const slots: Date[] = [];
  for (const [from, to] of part.ranges) {
    for (let minutes = from * 60; minutes < to * 60; minutes += STEP_MINUTES) {
      const slot = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
      if (slot.getTime() > now + SLACK_MS) slots.push(slot);
    }
  }
  return slots;
}

function partOf(date: Date): Part {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

/** Next quarter hour at least `minutes` from now. */
function roundedFromNow(minutes: number): Date {
  const date = new Date(Date.now() + minutes * 60_000);
  date.setSeconds(0, 0);
  const rest = date.getMinutes() % STEP_MINUTES;
  if (rest) date.setMinutes(date.getMinutes() + STEP_MINUTES - rest);
  return date;
}

function atHour(day: Date, hour: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0);
}

interface DateTimePickerProps {
  value: Date | null;
  onChange: (value: Date) => void;
}

/** Calendar plus time picker for booking a call: quick picks, a month view and quarter-hour times. */
export function DateTimePicker({ value, onChange }: DateTimePickerProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language || 'en';
  const today = startOfDay(new Date());
  const lastDay = addDays(today, DAYS_AHEAD);

  const [day, setDay] = useState<Date>(() => (value ? startOfDay(value) : today));
  const [month, setMonth] = useState(() => new Date(day.getFullYear(), day.getMonth(), 1));
  const [part, setPart] = useState<Part>(() => {
    if (value) return partOf(value);
    const next = roundedFromNow(30);
    return sameDay(next, today) ? partOf(next) : 'morning';
  });

  const quick = useMemo(() => {
    const tomorrow = addDays(today, 1);
    const tonight = atHour(today, 20);
    const options = [
      { key: 'inAnHour', label: t('schedule.inAnHour'), at: roundedFromNow(60) },
      { key: 'tonight', label: t('schedule.tonight'), at: tonight },
      { key: 'tomorrowMorning', label: t('schedule.tomorrowMorning'), at: atHour(tomorrow, 9) },
      { key: 'tomorrowEvening', label: t('schedule.tomorrowEvening'), at: atHour(tomorrow, 18) },
    ];
    return options.filter((option) => option.at.getTime() > Date.now() + SLACK_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `today` only changes at midnight
  }, [t, today.getTime()]);

  const weekdays = useMemo(() => {
    // 5 Jan 2026 is a Monday; weeks start on Monday.
    return Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 5 + i).toLocaleDateString(locale, { weekday: 'narrow' }));
  }, [locale]);

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const list: (Date | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= count; d += 1) list.push(new Date(month.getFullYear(), month.getMonth(), d));
    while (list.length % 7) list.push(null);
    return list;
  }, [month]);

  const partInfo = PARTS.find((item) => item.key === part) ?? MORNING;
  const slots = useMemo(() => slotsFor(day, partInfo), [day, partInfo]);
  const canPrev = month.getTime() > new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const canNext = new Date(month.getFullYear(), month.getMonth() + 1, 1).getTime() <= lastDay.getTime();

  const pickDay = (next: Date) => {
    setDay(next);
    // Keep the same time of day when it is still possible on the new day.
    if (value) {
      const moved = new Date(next.getFullYear(), next.getMonth(), next.getDate(), value.getHours(), value.getMinutes());
      if (moved.getTime() > Date.now() + SLACK_MS) onChange(moved);
    }
  };

  const pickQuick = (at: Date) => {
    const start = startOfDay(at);
    setDay(start);
    setMonth(new Date(start.getFullYear(), start.getMonth(), 1));
    setPart(partOf(at));
    onChange(at);
  };

  const monthTitle = month.toLocaleDateString(locale, { month: 'long', year: 'numeric' });

  return (
    <View style={styles.root}>
      {quick.length > 0 ? (
        <View style={styles.quick}>
          {quick.map((option) => {
            const active = value?.getTime() === option.at.getTime();
            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => pickQuick(option.at)}
                style={({ pressed }) => [styles.quickChip, active ? styles.on : null, pressed ? styles.pressed : null]}
              >
                <MediumText fontSize={14} color={active ? colors.black : colors.white}>
                  {option.label}
                </MediumText>
                <MediumText fontSize={12} color={active ? colors.black : colors.gray}>
                  {formatClock(option.at)}
                </MediumText>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={styles.calendar}>
        <View style={styles.monthRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('schedule.prevMonth')}
            disabled={!canPrev}
            onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            style={[styles.arrow, !canPrev ? styles.disabled : null]}
          >
            <ChevronLeft size={20} color={colors.white} />
          </Pressable>
          <BoldText fontSize={16} style={styles.monthTitle}>
            {monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1)}
          </BoldText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('schedule.nextMonth')}
            disabled={!canNext}
            onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            style={[styles.arrow, !canNext ? styles.disabled : null]}
          >
            <ChevronRight size={20} color={colors.white} />
          </Pressable>
        </View>
        <View style={styles.week}>
          {weekdays.map((label, index) => (
            <MediumText key={index} fontSize={12} color={colors.gray} style={styles.weekday}>
              {label}
            </MediumText>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((cell, index) => {
            if (!cell) return <View key={`blank-${index}`} style={styles.cell} />;
            const past = cell.getTime() < today.getTime() || cell.getTime() > lastDay.getTime();
            const selected = sameDay(cell, day);
            const isToday = sameDay(cell, today);
            return (
              <Pressable
                key={cell.getTime()}
                accessibilityRole="button"
                accessibilityLabel={cell.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
                accessibilityState={{ selected, disabled: past }}
                disabled={past}
                onPress={() => pickDay(cell)}
                style={styles.cell}
              >
                <View style={[styles.dayDot, selected ? styles.on : isToday ? styles.today : null]}>
                  <MediumText fontSize={15} color={selected ? colors.black : past ? colors.gray65 : colors.white}>
                    {cell.getDate()}
                  </MediumText>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.parts}>
        {PARTS.map((item) => {
          const active = item.key === part;
          const Icon = item.icon;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setPart(item.key)}
              style={[styles.part, active ? styles.on : null]}
            >
              <Icon size={16} color={active ? colors.black : colors.white} />
              <MediumText fontSize={12} color={active ? colors.black : colors.white} numberOfLines={1}>
                {t(`schedule.${item.key}`)}
              </MediumText>
            </Pressable>
          );
        })}
      </View>

      {slots.length > 0 ? (
        <View style={styles.slots}>
          {slots.map((slot) => {
            const active = value?.getTime() === slot.getTime();
            return (
              <Pressable
                key={slot.getTime()}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => onChange(slot)}
                style={({ pressed }) => [styles.slot, active ? styles.on : null, pressed ? styles.pressed : null]}
              >
                <MediumText fontSize={14} color={active ? colors.black : colors.white}>
                  {formatClock(slot)}
                </MediumText>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <MediumText fontSize={14} color={colors.gray} style={styles.none}>
          {t('schedule.noTimes')}
        </MediumText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: {
    flexGrow: 1,
    flexBasis: '45%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  calendar: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 6 },
  monthRow: { flexDirection: 'row', alignItems: 'center' },
  monthTitle: { flex: 1, textAlign: 'center' },
  arrow: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  disabled: { opacity: 0.3 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  dayDot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: colors.gray },
  on: { backgroundColor: colors.pureWhite, borderColor: colors.pureWhite },
  pressed: { opacity: 0.7 },
  parts: { flexDirection: 'row', gap: 6 },
  part: {
    flex: 1,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  slots: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%', rowGap: 8 },
  slot: {
    width: '23.5%',
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  none: { textAlign: 'center', paddingVertical: 12 },
});

import { ChevronRight } from 'lucide-react-native';
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

import { MediumText, RegularText } from './Text';

interface SettingsRowProps {
  icon: ReactNode;
  title: string;
  value?: string;
  hint?: string;
  onPress?: () => void;
  right?: ReactNode;
  tone?: 'default' | 'danger';
  /** Shown under the title and hint, across the row: choices, for example. */
  below?: ReactNode;
}

export function SettingsRow({ icon, title, value, hint, onPress, right, tone = 'default', below }: SettingsRowProps) {
  // With a hint there is no room beside the text on a narrow phone: the value goes under it.
  const valueBelow = Boolean(value && hint);
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={title}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed && onPress ? colors.cardStrong : 'transparent' }]}
    >
      <View style={[styles.icon, tone === 'danger' ? styles.iconDanger : null, below ? styles.iconTop : null]}>{icon}</View>
      <View style={styles.text}>
        <MediumText fontSize={16} color={tone === 'danger' ? DANGER : colors.white}>
          {title}
        </MediumText>
        {hint ? (
          <RegularText fontSize={13} color={colors.gray}>
            {hint}
          </RegularText>
        ) : null}
        {value && valueBelow ? (
          <View style={styles.valuePill}>
            <MediumText fontSize={13} color={colors.white} numberOfLines={1}>
              {value}
            </MediumText>
          </View>
        ) : null}
        {below ? <View style={styles.below}>{below}</View> : null}
      </View>
      {value && !valueBelow ? (
        <RegularText fontSize={14} color={colors.gray} numberOfLines={1} style={styles.value}>
          {value}
        </RegularText>
      ) : null}
      {right ?? (onPress && tone === 'default' ? <ChevronRight size={18} color={colors.gray} /> : null)}
    </Pressable>
  );
}

const DANGER = '#E5383B';

/** Rows in one rounded card, with a thin line between them. */
export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={styles.group}>
      {title ? (
        <MediumText fontSize={14} color={colors.gray} style={styles.groupTitle}>
          {title}
        </MediumText>
      ) : null}
      <View style={styles.card}>
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 58 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cardStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDanger: { backgroundColor: '#E5383B26' },
  // A tall row with choices keeps its icon beside the title.
  iconTop: { alignSelf: 'flex-start', marginTop: 2 },
  // Starts under the text, past the icon, like the lists on a phone's own settings.
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 64 },
  text: { flex: 1, gap: 2 },
  value: { maxWidth: 130 },
  valuePill: { alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.cardStrong, maxWidth: '100%' },
  below: { marginTop: 10 },
  group: { gap: 8 },
  groupTitle: { marginLeft: 6 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
});

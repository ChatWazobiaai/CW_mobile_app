import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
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
}

export function SettingsRow({ icon, title, value, hint, onPress, right, tone = 'default' }: SettingsRowProps) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={title}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.icon}>{icon}</View>
      <View style={styles.text}>
        <MediumText fontSize={16} color={colors.white}>
          {title}
        </MediumText>
        {hint ? (
          <RegularText fontSize={13} color={colors.gray}>
            {hint}
          </RegularText>
        ) : null}
      </View>
      {value ? (
        <RegularText fontSize={14} color={colors.gray} numberOfLines={1} style={styles.value}>
          {value}
        </RegularText>
      ) : null}
      {right ?? (onPress && tone === 'default' ? <ChevronRight size={18} color={colors.gray} /> : null)}
    </Pressable>
  );
}

export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title ? (
        <MediumText fontSize={13} color={colors.gray} style={styles.groupTitle}>
          {title.toUpperCase()}
        </MediumText>
      ) : null}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14, minHeight: 60 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.grayFaded,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  value: { maxWidth: 130 },
  group: { gap: 8 },
  groupTitle: { marginLeft: 6, letterSpacing: 0.6 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
});

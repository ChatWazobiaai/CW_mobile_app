import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useSingleTap } from '@/hooks/useSingleTap';
import { colors, radius } from '@/theme';

import { BoldText } from './Text';

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'light' | 'dark' | 'primary' | 'outline' | 'danger';
  icon?: React.ReactNode;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const BUTTON_HEIGHT = 52;
export const COMPACT_HEIGHT = 44;

const palette = {
  light: { bg: colors.white, fg: colors.black, border: colors.white },
  dark: { bg: colors.black, fg: colors.white, border: colors.black },
  primary: { bg: colors.primary, fg: colors.black, border: colors.primary },
  outline: { bg: colors.transparent, fg: colors.white, border: colors.border },
  danger: { bg: colors.transparent, fg: colors.white, border: colors.white },
} as const;

export function Button({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'light',
  icon,
  compact = false,
  style,
  testID,
}: ButtonProps) {
  // A quick double tap runs the action once.
  const singleTap = useSingleTap(onPress);
  const tone = palette[variant];
  const blocked = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={singleTap}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : null,
        { backgroundColor: tone.bg, borderColor: tone.border, opacity: blocked ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={tone.fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <BoldText fontSize={compact ? 15 : 16} color={tone.fg} numberOfLines={1}>
            {title}
          </BoldText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Every button in the app shares these two sizes, so screens line up.
  base: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    height: BUTTON_HEIGHT,
    maxHeight: BUTTON_HEIGHT,
  },
  compact: { height: COMPACT_HEIGHT, maxHeight: COMPACT_HEIGHT, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

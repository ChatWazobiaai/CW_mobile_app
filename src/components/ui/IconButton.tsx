import React from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { useSingleTap } from '@/hooks/useSingleTap';
import { colors } from '@/theme';

interface IconButtonProps {
  children: React.ReactNode;
  onPress: () => void;
  label: string;
  size?: number;
  backgroundColor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  children,
  onPress,
  label,
  size = 44,
  backgroundColor = colors.card,
  disabled = false,
  style,
}: IconButtonProps) {
  // A quick double tap runs the action once.
  const singleTap = useSingleTap(onPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      disabled={disabled}
      onPress={singleTap}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

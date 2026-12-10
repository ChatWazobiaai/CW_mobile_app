import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { colors, fontFamily, type FontWeightName } from '@/theme';

export interface AppTextProps extends TextProps {
  weight?: FontWeightName;
  fontSize?: number;
  color?: string;
  center?: boolean;
  style?: StyleProp<TextStyle>;
}

/** Base text. Always upright (the design system has no italics). */
export function AppText({
  weight = 'regular',
  fontSize = 16,
  color = colors.white,
  center = false,
  style,
  ...rest
}: AppTextProps) {
  return (
    <Text
      allowFontScaling={false}
      {...rest}
      style={[
        { fontFamily: fontFamily[weight], fontSize, color, fontStyle: 'normal' },
        center ? { textAlign: 'center' } : null,
        style,
      ]}
    />
  );
}

type VariantProps = Omit<AppTextProps, 'weight'>;

const variant = (weight: FontWeightName) =>
  function Variant(props: VariantProps) {
    return <AppText weight={weight} {...props} />;
  };

export const BlackText = variant('black');
export const ExtraBoldText = variant('extraBold');
export const BoldText = variant('bold');
export const SemiBoldText = variant('semiBold');
export const MediumText = variant('medium');
export const RegularText = variant('regular');
export const LightText = variant('light');

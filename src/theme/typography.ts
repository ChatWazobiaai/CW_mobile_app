export const fontFiles = {
  'Lufga-Thin': require('../../assets/fonts/LufgaThin.ttf'),
  'Lufga-ExtraLight': require('../../assets/fonts/LufgaExtraLight.ttf'),
  'Lufga-Light': require('../../assets/fonts/LufgaLight.ttf'),
  'Lufga-Regular': require('../../assets/fonts/LufgaRegular.ttf'),
  'Lufga-Medium': require('../../assets/fonts/LufgaMedium.ttf'),
  'Lufga-SemiBold': require('../../assets/fonts/LufgaSemiBold.ttf'),
  'Lufga-Bold': require('../../assets/fonts/LufgaBold.ttf'),
  'Lufga-ExtraBold': require('../../assets/fonts/LufgaExtraBold.ttf'),
  'Lufga-Black': require('../../assets/fonts/LufgaBlack.ttf'),
} as const;

export type FontWeightName =
  | 'thin'
  | 'extraLight'
  | 'light'
  | 'regular'
  | 'medium'
  | 'semiBold'
  | 'bold'
  | 'extraBold'
  | 'black';

export const fontFamily: Record<FontWeightName, keyof typeof fontFiles> = {
  thin: 'Lufga-Thin',
  extraLight: 'Lufga-ExtraLight',
  light: 'Lufga-Light',
  regular: 'Lufga-Regular',
  medium: 'Lufga-Medium',
  semiBold: 'Lufga-SemiBold',
  bold: 'Lufga-Bold',
  extraBold: 'Lufga-ExtraBold',
  black: 'Lufga-Black',
};

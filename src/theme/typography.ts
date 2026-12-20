/**
 * Only the weights the app draws with are loaded, so startup waits for four fonts instead of nine.
 * The rarer weights below map to the nearest of these.
 */
export const fontFiles = {
  'Lufga-Regular': require('../../assets/fonts/LufgaRegular.ttf'),
  'Lufga-Medium': require('../../assets/fonts/LufgaMedium.ttf'),
  'Lufga-SemiBold': require('../../assets/fonts/LufgaSemiBold.ttf'),
  'Lufga-Bold': require('../../assets/fonts/LufgaBold.ttf'),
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
  thin: 'Lufga-Regular',
  extraLight: 'Lufga-Regular',
  light: 'Lufga-Regular',
  regular: 'Lufga-Regular',
  medium: 'Lufga-Medium',
  semiBold: 'Lufga-SemiBold',
  bold: 'Lufga-Bold',
  extraBold: 'Lufga-Bold',
  black: 'Lufga-Bold',
};

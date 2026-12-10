export { colors } from './colors';
export type { ColorName } from './colors';
export { fontFamily, fontFiles } from './typography';
export type { FontWeightName } from './typography';

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Letter spacing for every text input, so typed text reads as clearly as the labels. */
export const inputLetterSpacing = 0.4;

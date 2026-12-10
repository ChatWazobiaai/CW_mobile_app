/**
 * Strict monochrome palette: pure black, pure white and neutral grays only.
 * Every gray has equal red, green and blue so nothing carries a tint.
 */
export const colors = {
  /** Accent on dark surfaces: buttons, active states, highlights. */
  primary: '#FFFFFF',
  /** Accent on light surfaces such as the chat screen. */
  accentOnLight: '#000000',
  primaryFaded: '#FFFFFF22',
  black: '#000000',
  ink: '#0A0A0A',
  white: '#FFFFFF',
  pureWhite: '#FFFFFF',
  gray: '#8C8C8C',
  gray65: '#8C8C8C80',
  grayFaded: '#8C8C8C18',
  grayLight: '#BDBDBD',
  card: '#FFFFFF12',
  cardStrong: '#FFFFFF1F',
  inputFill: '#FFFFFF09',
  surface: '#141414',
  surfaceAlt: '#1F1F1F',
  surfaceRaised: '#2B2B2B',
  border: '#FFFFFF1A',
  bubbleMine: '#000000',
  bubbleTheirs: '#FFFFFF',
  bubbleTheirsText: '#000000',
  chatBackground: '#F2F2F2',
  chatField: '#E5E5E5',
  overlay: '#000000B3',
  /** Android stand-ins for glass, and the hairline that outlines blurred surfaces. */
  glassDark: '#141414D9',
  glassLight: '#FFFFFFD9',
  glassEdge: '#FFFFFF33',
  glassEdgeOnLight: '#00000022',
  /**
   * Home screen only: the green and cream of the home design mockup. Everything else stays
   * monochrome.
   */
  homeGreen: '#14D163',
  homeIcon: '#DAD6CF',
  homeTile: '#141414',
  homeTileEdge: '#FFFFFF24',
  homeGlowTile: '#1B1B1B',
  transparent: 'transparent',
  /** On-state of toggles: the one green outside games, so "on" reads at a glance. */
  switchOn: '#25C26E',
} as const;

export type ColorName = keyof typeof colors;

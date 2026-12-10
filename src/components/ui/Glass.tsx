import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

/** True on iOS 26 and later, where the system draws real Liquid Glass. */
export const liquidGlass = Platform.OS === 'ios' && isLiquidGlassAvailable();

interface GlassProps extends Omit<ViewProps, 'style'> {
  /** Dark glass carries white content; light glass carries black content. */
  tone?: 'dark' | 'light';
  /** Lets Liquid Glass react to touch. Use on buttons. */
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * A translucent surface in the platform's own material:
 *  - iOS 26+: Liquid Glass.
 *  - earlier iOS: a system blur material.
 *  - Android: a frosted, semi-opaque fill with a hairline edge. Android has no system
 *    glass, and live blur there needs a dedicated blur target behind every surface.
 * Give it the shape (radius, padding, layout) through `style`; it supplies the material.
 */
export function Glass({ tone = 'dark', interactive = false, style, children, ...rest }: GlassProps) {
  if (liquidGlass) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={tone}
        isInteractive={interactive}
        style={[styles.clip, style]}
        {...rest}
      >
        {children}
      </GlassView>
    );
  }
  const edge = tone === 'dark' ? styles.edgeDark : styles.edgeLight;
  if (Platform.OS === 'ios') {
    return (
      <BlurView
        tint={tone === 'dark' ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
        intensity={80}
        style={[styles.clip, edge, style]}
        {...rest}
      >
        {children}
      </BlurView>
    );
  }
  return (
    <View style={[styles.clip, edge, tone === 'dark' ? styles.frostDark : styles.frostLight, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  edgeDark: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.glassEdge },
  edgeLight: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.glassEdgeOnLight },
  frostDark: { backgroundColor: colors.glassDark },
  frostLight: { backgroundColor: colors.glassLight },
});

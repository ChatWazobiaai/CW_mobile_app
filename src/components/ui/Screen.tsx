import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

import { colors } from '@/theme';

interface ScreenProps {
  children: React.ReactNode;
  background?: ImageSourcePropType;
  backgroundColor?: string;
  statusBar?: 'light' | 'dark';
  edges?: Edge[];
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Screen({
  children,
  background,
  backgroundColor = colors.black,
  statusBar = 'light',
  edges = ['top', 'bottom'],
  padded = true,
  style,
}: ScreenProps) {
  // Spacing for the notch and home bar comes straight from the known insets, so the header and
  // bottom bar sit in place from the first frame instead of shifting once measured.
  const insets = useSafeAreaInsets();
  const safe = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
    // Side spacing only when asked for: a 0 here would cancel the screen's own side padding.
    ...(edges.includes('left') ? { paddingLeft: insets.left + (padded ? 16 : 0) } : {}),
    ...(edges.includes('right') ? { paddingRight: insets.right + (padded ? 16 : 0) } : {}),
  };
  const body = <View style={[styles.flex, padded ? styles.padded : null, safe, style]}>{children}</View>;
  return (
    <View style={[styles.flex, { backgroundColor }]}>
      <StatusBar style={statusBar} />
      {background ? <Image source={background} resizeMode="cover" style={styles.background} /> : null}
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  background: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  padded: { paddingHorizontal: 16 },
});

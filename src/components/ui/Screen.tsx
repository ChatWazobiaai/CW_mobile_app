import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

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
  const body = (
    <SafeAreaView edges={edges} style={[styles.flex, padded ? styles.padded : null, style]}>
      {children}
    </SafeAreaView>
  );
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

import React from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { BoldText, RegularText } from './Text';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  message?: string;
  action?: React.ReactNode;
  tint?: string;
}

export function EmptyState({ icon, title, message, action, tint = colors.white }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}>{icon}</View>
      <BoldText fontSize={18} color={tint} center>
        {title}
      </BoldText>
      {message ? (
        <RegularText fontSize={14} color={colors.gray} center>
          {message}
        </RegularText>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.gray65,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  action: { marginTop: 12, alignSelf: 'stretch' },
});

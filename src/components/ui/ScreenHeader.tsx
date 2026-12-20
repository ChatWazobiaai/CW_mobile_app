import { useRouter } from '@/hooks/useRouter';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { BackTriangle } from './BackTriangle';
import { BoldText, RegularText } from './Text';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
  hideBack?: boolean;
  tint?: string;
  /** Title size; 22 by default. */
  titleSize?: number;
}

export function ScreenHeader({ title, subtitle, right, onBack, hideBack = false, tint = colors.white, titleSize = 22 }: ScreenHeaderProps) {
  const router = useRouter();
  const goBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return (
    <View style={styles.row}>
      {hideBack ? null : (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={goBack} style={styles.back}>
          <BackTriangle color={tint} />
        </Pressable>
      )}
      <View style={styles.titles}>
        <BoldText fontSize={titleSize} color={tint} numberOfLines={1}>
          {title}
        </BoldText>
        {subtitle ? (
          <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
            {subtitle}
          </RegularText>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, minHeight: 60 },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

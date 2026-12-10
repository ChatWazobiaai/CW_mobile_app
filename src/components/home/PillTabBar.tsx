import type { Tabs } from 'expo-router';
import { House, Settings } from 'lucide-react-native';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass, SemiBoldText } from '@/components/ui';
import { colors, radius } from '@/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const auntySabi = require('../../../assets/images/ai.png');

/** Floating pill navigation: Home, Settings and the Aunty Sabi assistant. */
export function PillTabBar({ state, navigateToTab }: TabBarProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const labels: Record<string, string> = {
    index: t('tabs.home'),
    settings: t('tabs.settings'),
    assistant: t('tabs.assistant'),
  };

  return (
    <View pointerEvents="box-none" style={[styles.host, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Glass tone="dark" style={styles.pill}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const tint = focused ? colors.black : colors.white;
          const onPress = () => {
            if (!focused) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={labels[route.name] ?? route.name}
              onPress={onPress}
              style={[styles.item, focused ? styles.itemActive : null]}
            >
              {route.name === 'assistant' ? (
                <Image source={auntySabi} style={styles.avatar} />
              ) : route.name === 'settings' ? (
                <Settings size={20} color={tint} />
              ) : (
                <House size={20} color={tint} />
              )}
              {focused || route.name === 'assistant' ? (
                <SemiBoldText fontSize={14} color={tint} numberOfLines={1}>
                  {labels[route.name] ?? route.name}
                </SemiBoldText>
              ) : null}
            </Pressable>
          );
        })}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 6,
    borderRadius: radius.pill,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  itemActive: { backgroundColor: colors.primary },
  avatar: { width: 28, height: 28, borderRadius: 14 },
});

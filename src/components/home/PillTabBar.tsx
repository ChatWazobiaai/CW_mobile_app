import type { Tabs } from 'expo-router';
import { House, Settings } from 'lucide-react-native';
import { useRef, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass, SemiBoldText } from '@/components/ui';
import { useHomeCounts } from '@/hooks/useHomeCounts';
import { toggleSabiPersona, useSabiPersona } from '@/hooks/useSabiPersona';
import { colors, radius } from '@/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const auntySabi = require('../../../assets/images/ai.png');
const uncleSabi = require('../../../assets/images/uncle-sabi.png');

/** Two taps on the Sabi tab within this long switch between Aunty and Uncle Sabi. */
const DOUBLE_TAP_MS = 300;

/** Floating pill navigation: Home, Settings and the Sabi assistant (double-tap it to switch Aunty and Uncle). */
export function PillTabBar({ state, navigateToTab }: TabBarProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Everything waiting on the home wheel, so it shows from the other tabs too.
  const { total } = useHomeCounts();
  const persona = useSabiPersona();
  const lastSabiTap = useRef(0);

  const labels: Record<string, string> = {
    index: t('tabs.home'),
    settings: t('tabs.settings'),
    assistant: persona === 'uncle' ? t('assistant.uncleTitle') : t('tabs.assistant'),
  };

  return (
    <View pointerEvents="box-none" style={[styles.host, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Glass tone="dark" style={styles.pill}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const tint = focused ? colors.black : colors.white;
          const onPress = () => {
            if (route.name === 'assistant') {
              // A quick second tap switches Sabi: Aunty to Uncle, Uncle to Aunty.
              const now = Date.now();
              if (now - lastSabiTap.current < DOUBLE_TAP_MS) {
                lastSabiTap.current = 0;
                toggleSabiPersona();
                return;
              }
              lastSabiTap.current = now;
            }
            if (!focused) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={route.name === 'index' && total > 0 ? t('home.newCount', { name: labels.index, count: total }) : (labels[route.name] ?? route.name)}
              onPress={onPress}
              style={[styles.item, focused ? styles.itemActive : null]}
            >
              {route.name === 'assistant' ? (
                <Image source={persona === 'uncle' ? uncleSabi : auntySabi} style={styles.avatar} />
              ) : route.name === 'settings' ? (
                <Settings size={20} color={tint} />
              ) : (
                <View>
                  <House size={20} color={tint} />
                  {total > 0 && !focused ? (
                    <View pointerEvents="none" style={styles.badge}>
                      <SemiBoldText fontSize={10} color={colors.pureWhite}>
                        {total > 99 ? '99+' : String(total)}
                      </SemiBoldText>
                    </View>
                  ) : null}
                </View>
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
  badge: {
    position: 'absolute',
    top: -8,
    right: -12,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E5383B',
  },
});

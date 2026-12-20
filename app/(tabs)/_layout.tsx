import { Tabs } from 'expo-router';

import { PillTabBar } from '@/components/home/PillTabBar';
import { colors } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PillTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.black }, freezeOnBlur: true }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="settings" />
      <Tabs.Screen name="assistant" />
    </Tabs>
  );
}

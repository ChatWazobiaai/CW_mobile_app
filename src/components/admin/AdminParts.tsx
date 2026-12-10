import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MediumText } from '@/components/ui';
import { colors } from '@/theme';
import type { AdminRoute } from '@/types/shared';

/** Screens a push can open, in the order admins see them. */
export const ADMIN_ROUTES: AdminRoute[] = ['/games', '/games/ludo', '/games/whot', '/games/ayo', '/games/danfo-run', '/games/words', '/games/scoreboard', '/chats', '/credits', '/'];

const ROUTE_KEYS: Record<AdminRoute, string> = {
  '/games': 'admin.route.games',
  '/games/ludo': 'admin.route.ludo',
  '/games/whot': 'admin.route.whot',
  '/games/ayo': 'admin.route.ayo',
  '/games/danfo-run': 'admin.route.danfo',
  '/games/words': 'admin.route.words',
  '/games/scoreboard': 'admin.route.scoreboard',
  '/chats': 'admin.route.chats',
  '/credits': 'admin.route.credits',
  '/': 'admin.route.home',
};

export const routeKey = (route: string): string => ROUTE_KEYS[route as AdminRoute] ?? 'admin.route.home';

/** A row of choice chips. */
export function Chips<T extends string>({ options, value, onChange, label }: { options: T[]; value: T; onChange: (value: T) => void; label: (value: T) => string }) {
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const on = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option)}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <MediumText fontSize={13} color={on ? colors.black : colors.white}>
              {label(option)}
            </MediumText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Picks the screen a push opens. */
export function RoutePicker({ value, onChange }: { value: AdminRoute; onChange: (route: AdminRoute) => void }) {
  const { t } = useTranslation();
  return <Chips options={ADMIN_ROUTES} value={value} onChange={onChange} label={(route) => t(routeKey(route))} />;
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.gray65, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { backgroundColor: colors.white, borderColor: colors.white },
});

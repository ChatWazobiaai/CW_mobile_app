import type { LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { MediumText } from '@/components/ui';
import { colors, radius } from '@/theme';

/** A question during a call ("Ada wants to share their screen") with Decline and Allow. */
export function CallPrompt({ text, Icon, onAnswer }: { text: string; Icon: LucideIcon; onAnswer: (allow: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <View style={styles.top}>
        <View style={styles.icon}>
          <Icon size={18} color={colors.pureWhite} />
        </View>
        <MediumText fontSize={15} color={colors.pureWhite} style={styles.text}>
          {text}
        </MediumText>
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={() => onAnswer(false)} style={({ pressed }) => [styles.button, styles.decline, pressed ? styles.pressed : null]}>
          <MediumText fontSize={15} color={colors.pureWhite}>
            {t('calls.promptDecline')}
          </MediumText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => onAnswer(true)} style={({ pressed }) => [styles.button, styles.allow, pressed ? styles.pressed : null]}>
          <MediumText fontSize={15} color={colors.pureWhite}>
            {t('calls.promptAllow')}
          </MediumText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', left: 16, right: 16, top: 120, zIndex: 30, padding: 14, gap: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  actions: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  decline: { backgroundColor: colors.surfaceRaised },
  allow: { backgroundColor: colors.switchOn },
  pressed: { opacity: 0.7 },
});

import { useRouter } from '@/hooks/useRouter';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BackTriangle, BoldText, RegularText, Screen } from '@/components/ui';
import { colors } from '@/theme';

export const AUTH_STEPS = 4;

interface AuthScaffoldProps {
  /** 1-based position in the sign-up flow. */
  step: number;
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Primary action; it stays pinned above the keyboard. */
  footer?: ReactNode;
  /** Hide the back control on steps that cannot be undone by going back. */
  canGoBack?: boolean;
}

/** Shared frame for the sign-up steps: back control, progress, heading, body, pinned action. */
export function AuthScaffold({ step, title, subtitle, children, footer, canGoBack = true }: AuthScaffoldProps) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen>
      <View style={styles.top}>
        {canGoBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            hitSlop={12}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
            style={styles.back}
          >
            <BackTriangle />
          </Pressable>
        ) : (
          <View style={styles.back} />
        )}
        <View
          style={styles.progress}
          accessibilityRole="progressbar"
          accessibilityLabel={t('auth.stepOf', { step, total: AUTH_STEPS })}
          accessibilityValue={{ min: 1, max: AUTH_STEPS, now: step }}
        >
          {Array.from({ length: AUTH_STEPS }, (_, index) => (
            <View key={index} style={[styles.bar, index < step ? styles.barDone : null]} />
          ))}
        </View>
        <View style={styles.back} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heading}>
            <BoldText fontSize={28}>{title}</BoldText>
            <RegularText fontSize={15} color={colors.gray} style={styles.subtitle}>
              {subtitle}
            </RegularText>
          </View>
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 12 },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  progress: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  bar: { width: 28, height: 4, borderRadius: 2, backgroundColor: colors.cardStrong },
  barDone: { backgroundColor: colors.white },
  content: { flexGrow: 1, paddingTop: 20, paddingBottom: 16, gap: 28 },
  heading: { gap: 8 },
  subtitle: { lineHeight: 21 },
  footer: { paddingTop: 8, paddingBottom: 12 },
});

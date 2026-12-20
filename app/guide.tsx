import { X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { GuideGlyph } from '@/components/guide/GuideGlyph';
import { BoldText, MediumText, RegularText } from '@/components/ui';
import { guideFor } from '@/content/guide';
import { markGuideSeen } from '@/hooks/useGuideSeen';
import { useRouter } from '@/hooks/useRouter';
import { colors, radius } from '@/theme';

const SLIDE_MS = 6500;
const SWIPE = 40;
const HOLD_MS = 280;

/**
 * The feature guide as a status: one slide per feature with progress bars on top. Tap the right
 * side (or swipe left) for the next, the left side (or swipe right) for the previous; hold to pause.
 */
export default function GuideScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const slides = guideFor(i18n.language).features;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const touch = useRef({ x: 0, at: 0 });
  const [enter] = useState(() => new Animated.Value(0));

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const go = useCallback(
    (to: number) => {
      if (to < 0) {
        progress.setValue(0);
        setIndex(0);
        return;
      }
      if (to >= slides.length) {
        markGuideSeen();
        close();
        return;
      }
      progress.setValue(0);
      setIndex(to);
    },
    [close, progress, slides.length],
  );

  // Each slide fills its bar, then moves on; holding pauses where it is.
  useEffect(() => {
    if (paused) return;
    let current = 0;
    progress.stopAnimation((value) => {
      current = value;
    });
    const run = Animated.timing(progress, {
      toValue: 1,
      duration: Math.max(0, SLIDE_MS * (1 - current)),
      easing: Easing.linear,
      useNativeDriver: false,
    });
    run.start(({ finished }) => {
      if (finished) go(index + 1);
    });
    return () => run.stop();
  }, [go, index, paused, progress]);

  useEffect(() => {
    enter.setValue(0);
    Animated.spring(enter, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start();
  }, [enter, index]);

  const onTouchStart = (event: GestureResponderEvent) => {
    touch.current = { x: event.nativeEvent.pageX, at: Date.now() };
    setPaused(true);
  };
  const onTouchEnd = (event: GestureResponderEvent) => {
    const start = touch.current;
    const dx = event.nativeEvent.pageX - start.x;
    const held = Date.now() - start.at;
    setPaused(false);
    if (dx <= -SWIPE) go(index + 1);
    else if (dx >= SWIPE) go(index - 1);
    else if (held < HOLD_MS) go(start.x < width / 3 ? index - 1 : index + 1);
  };

  const slide = slides[index];
  if (!slide) return null;
  const last = index === slides.length - 1;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={styles.bars}>
          {slides.map((item, at) => (
            <View key={item.title} style={styles.bar}>
              <Animated.View
                style={[
                  styles.fill,
                  {
                    width:
                      at < index
                        ? '100%'
                        : at > index
                          ? '0%'
                          : progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                  },
                ]}
              />
            </View>
          ))}
        </View>
        <View style={styles.header}>
          <View style={styles.badge}>
            <GuideGlyph icon="sabi" size={20} color={colors.black} />
          </View>
          <View style={styles.flex}>
            <BoldText fontSize={17} numberOfLines={1}>
              {t('help.guideTitle')}
            </BoldText>
            <RegularText fontSize={13} color={colors.gray}>
              {t('help.stepOf', { current: index + 1, total: slides.length })}
            </RegularText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={8}
            onPress={close}
            style={({ pressed }) => [styles.close, pressed ? { opacity: 0.7 } : null]}
          >
            <X size={20} color={colors.white} />
          </Pressable>
        </View>

        <View
          style={styles.stage}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`${slide.title}. ${slide.body}`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => go(event.nativeEvent.actionName === 'increment' ? index + 1 : index - 1)}
        >
          <Animated.View
            style={[
              styles.content,
              {
                opacity: enter,
                transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
              },
            ]}
          >
            <Animated.View style={[styles.hero, { transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
              <GuideGlyph icon={slide.icon} size={56} color={colors.black} />
            </Animated.View>
            <BoldText fontSize={28} center>
              {slide.title}
            </BoldText>
            <RegularText fontSize={17} color={colors.grayLight} center>
              {slide.body}
            </RegularText>
            <View style={styles.steps}>
              {slide.steps.map((step, number) => (
                <View key={step} style={styles.step}>
                  <View style={styles.number}>
                    <BoldText fontSize={12} color={colors.black}>
                      {number + 1}
                    </BoldText>
                  </View>
                  <RegularText fontSize={15} color={colors.white} style={styles.flex}>
                    {step}
                  </RegularText>
                </View>
              ))}
            </View>
          </Animated.View>
        </View>

        <View style={styles.footer}>
          <Pressable accessibilityRole="button" disabled={index === 0} onPress={() => go(index - 1)} style={[styles.nav, { opacity: index === 0 ? 0.35 : 1 }]}>
            <MediumText fontSize={15}>{t('help.previous')}</MediumText>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => go(index + 1)} style={[styles.nav, styles.navMain]}>
            <MediumText fontSize={15} color={colors.black}>
              {last ? t('help.done') : t('help.next')}
            </MediumText>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  flex: { flex: 1 },
  bars: { flexDirection: 'row', gap: 5, paddingHorizontal: 16, paddingTop: 10 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF33', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.pureWhite },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  badge: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  content: { alignItems: 'center', gap: 14 },
  hero: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  steps: { alignSelf: 'stretch', gap: 12, marginTop: 14, backgroundColor: colors.card, borderRadius: radius.md, padding: 16 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  number: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingBottom: 8 },
  nav: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: radius.pill, backgroundColor: colors.card },
  navMain: { backgroundColor: colors.pureWhite },
});

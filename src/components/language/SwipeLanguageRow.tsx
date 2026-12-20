import { Check, Info, Star, StarOff } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { MediumText, RegularText } from '@/components/ui';
import { colors, radius } from '@/theme';
import type { LanguageOption } from '@/types/shared';

const ACTION = 76;
const ACTIONS = ACTION * 2;

interface Props {
  language: LanguageOption;
  selected: boolean;
  saving: boolean;
  favourite: boolean;
  /** Whether its swipe actions are showing; only one row is open at a time. */
  open: boolean;
  /** Slides the row open a little and back once, to show that it can be swiped. */
  hint?: boolean;
  onOpenChange: (open: boolean) => void;
  onPress: () => void;
  onToggleFavourite: () => void;
  onDetails: () => void;
}

/** A language in the list. Swipe it left for Favourite and Details. */
export function SwipeLanguageRow({ language, selected, saving, favourite, open, hint = false, onOpenChange, onPress, onToggleFavourite, onDetails }: Props) {
  const { t } = useTranslation();
  const [offset] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(offset, { toValue: open ? -ACTIONS : 0, useNativeDriver: true, bounciness: 0, speed: 20 }).start();
  }, [offset, open]);

  useEffect(() => {
    if (!hint) return;
    const peek = Animated.sequence([
      Animated.delay(600),
      Animated.timing(offset, { toValue: -ACTIONS, duration: 380, useNativeDriver: true }),
      Animated.delay(1100),
      Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 14 }),
    ]);
    peek.start();
    return () => peek.stop();
  }, [hint, offset]);

  const pan = useMemo(() => {
    const from = open ? -ACTIONS : 0;
    return PanResponder.create({
      // Only a clearly sideways drag opens the row, so the list still scrolls up and down.
      // Asked on the way down, so the row takes the drag before the language button keeps it.
      onMoveShouldSetPanResponderCapture: (_, gesture) => Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
      onPanResponderMove: (_, gesture) => {
        offset.setValue(Math.max(-ACTIONS - 24, Math.min(0, from + gesture.dx)));
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, gesture) => {
        const end = from + gesture.dx;
        const shouldOpen = end < -ACTIONS / 2 || gesture.vx < -0.4;
        Animated.spring(offset, { toValue: shouldOpen ? -ACTIONS : 0, useNativeDriver: true, bounciness: 0, speed: 20 }).start();
        if (shouldOpen !== open) onOpenChange(shouldOpen);
      },
      onPanResponderTerminate: () => {
        Animated.spring(offset, { toValue: from, useNativeDriver: true, bounciness: 0 }).start();
      },
    });
  }, [offset, open, onOpenChange]);

  const ink = selected ? colors.black : colors.white;
  return (
    <View style={styles.wrap}>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(favourite ? 'settings.unfavouriteLanguage' : 'settings.favouriteLanguage')}
          onPress={() => {
            onToggleFavourite();
            onOpenChange(false);
          }}
          style={({ pressed }) => [styles.action, styles.favourite, pressed ? styles.pressed : null]}
        >
          {favourite ? <StarOff size={20} color={colors.white} /> : <Star size={20} color={colors.white} />}
          <RegularText fontSize={11} numberOfLines={1}>
            {t(favourite ? 'settings.unfavouriteShort' : 'settings.favouriteShort')}
          </RegularText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.languageDetails')}
          onPress={() => {
            onDetails();
            onOpenChange(false);
          }}
          style={({ pressed }) => [styles.action, styles.details, pressed ? styles.pressed : null]}
        >
          <Info size={20} color={colors.black} />
          <RegularText fontSize={11} color={colors.black} numberOfLines={1}>
            {t('settings.detailsShort')}
          </RegularText>
        </Pressable>
      </View>
      <Animated.View style={{ transform: [{ translateX: offset }] }} {...pan.panHandlers}>
        <Pressable
          accessibilityRole="radio"
          accessibilityLabel={language.name}
          accessibilityState={{ selected }}
          accessibilityActions={[
            { name: 'favourite', label: t(favourite ? 'settings.unfavouriteLanguage' : 'settings.favouriteLanguage') },
            { name: 'details', label: t('settings.languageDetails') },
          ]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'favourite') onToggleFavourite();
            if (event.nativeEvent.actionName === 'details') onDetails();
          }}
          onPress={() => (open ? onOpenChange(false) : onPress())}
          style={[styles.row, selected ? styles.rowSelected : null]}
        >
          <View style={styles.text}>
            <View style={styles.titleLine}>
              <MediumText fontSize={16} color={selected ? colors.black : undefined} numberOfLines={1} style={styles.shrink}>
                {language.nativeName}
              </MediumText>
              {favourite ? <Star size={13} color={ink} fill={ink} /> : null}
            </View>
            <RegularText fontSize={13} color={selected ? colors.ink : colors.gray} numberOfLines={1}>
              {language.name}
            </RegularText>
          </View>
          {saving ? (
            <ActivityIndicator color={ink} />
          ) : selected ? (
            <View style={styles.tick}>
              <Check size={16} color={colors.pureWhite} strokeWidth={3} />
            </View>
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  actions: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row', justifyContent: 'flex-end', backgroundColor: colors.surface },
  action: { width: ACTION, alignItems: 'center', justifyContent: 'center', gap: 4 },
  favourite: { backgroundColor: colors.surfaceRaised },
  details: { backgroundColor: colors.pureWhite },
  pressed: { opacity: 0.7 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt },
  /** The chosen language: a solid white row, not an outline. */
  rowSelected: { backgroundColor: colors.pureWhite },
  tick: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
});

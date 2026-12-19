import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '@/theme';

import { Glass } from './Glass';

interface SheetProps {
  visible: boolean;
  /** Leave out for sheets that must be answered (no backdrop tap, no swipe to close). */
  onClose?: () => void;
  children: ReactNode;
  closeLabel: string;
  /**
   * Centred dialog instead of a bottom sheet. Only for content with a text field, where the
   * keyboard would cover a bottom sheet.
   */
  centered?: boolean;
  /** The content scrolls (a list): only the handle drags the sheet, so scrolling still works. */
  scrollable?: boolean;
  style?: StyleProp<ViewStyle>;
}

const OFFSCREEN = 900;
const DISMISS_DISTANCE = 90;

/** Bottom sheet with a drag handle on a dimmed backdrop; slides in and swipes down to close. */
export function Sheet({ visible, onClose, children, closeLabel, centered = false, scrollable = false, style }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const backdrop = useRef(new Animated.Value(0)).current;
  const offset = useRef(new Animated.Value(OFFSCREEN)).current;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      backdrop.setValue(0);
      offset.setValue(centered ? 40 : OFFSCREEN);
      Animated.parallel([
        Animated.timing(backdrop, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(offset, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
      return;
    }
    Animated.parallel([
      Animated.timing(backdrop, { toValue: 0, duration: 160, useNativeDriver: true }),
      Animated.timing(offset, {
        toValue: centered ? 40 : OFFSCREEN,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Even if the slide-out was cut short, a closed sheet must not stay on screen: an
      // invisible modal would swallow every tap. Reopening meanwhile keeps it.
      if (!visibleRef.current) setMounted(false);
    });
  }, [visible, centered, backdrop, offset]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Boolean(closeRef.current) && gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_event, gesture) => offset.setValue(Math.max(0, gesture.dy)),
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy > DISMISS_DISTANCE || gesture.vy > 1.2) closeRef.current?.();
          else Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(),
      }),
    [offset],
  );

  if (!mounted) return null;
  const opacity = centered ? backdrop : 1;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {/* A modal does not move for the keyboard on its own: lift the sheet so inputs stay visible. */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.root, centered ? styles.rootCentered : null]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdrop }]}>
          <Pressable accessibilityLabel={closeLabel} style={StyleSheet.absoluteFill} onPress={onClose} disabled={!onClose} />
        </Animated.View>
        <Animated.View
          {...(centered || scrollable ? {} : pan.panHandlers)}
          accessibilityViewIsModal
          style={[
            centered ? styles.centeredWrap : [styles.bottomWrap, { paddingBottom: insets.bottom + 10 }],
            { opacity, transform: [{ translateY: offset }] },
          ]}
        >
          <Glass tone="dark" style={[centered ? styles.card : [styles.sheet, { maxHeight: (screenHeight - insets.top) * 0.9 }], style]}>
            {centered ? null : (
              <View {...(scrollable ? pan.panHandlers : {})} style={styles.handleZone}>
                <View style={styles.handle} />
              </View>
            )}
            {children}
          </Glass>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  rootCentered: { justifyContent: 'center' },
  backdrop: { backgroundColor: colors.overlay },
  bottomWrap: { paddingHorizontal: 10 },
  centeredWrap: { paddingHorizontal: 22 },
  sheet: { borderRadius: radius.xl, paddingHorizontal: 20, paddingBottom: 20, gap: 14 },
  card: { borderRadius: radius.xl, padding: 20, gap: 14 },
  handleZone: { alignItems: 'center', paddingTop: 10, paddingBottom: 2 },
  handle: { width: 40, height: 5, borderRadius: radius.pill, backgroundColor: colors.gray65 },
});

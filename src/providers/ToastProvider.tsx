import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MediumText } from '@/components/ui/Text';
import { errorMessage, type LocalErrorCode } from '@/i18n';
import { radius } from '@/theme';

export type ToastTone = 'info' | 'success' | 'error' | 'warning';

interface ToastApi {
  show: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
  /** Shows the localised text for a server error code. */
  showError: (code: LocalErrorCode | null | undefined) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/**
 * Bright, high-contrast toasts that read on any screen: solid red for errors, solid green for
 * success, white with a coloured icon for warnings and information.
 */
const TONES: Record<ToastTone, { bg: string; fg: string; border: string; icon: string; Icon: typeof Info }> = {
  error: { bg: '#DC2626', fg: '#FFFFFF', border: '#DC2626', icon: '#FFFFFF', Icon: CircleAlert },
  success: { bg: '#16A34A', fg: '#FFFFFF', border: '#16A34A', icon: '#FFFFFF', Icon: CircleCheck },
  warning: { bg: '#FFFFFF', fg: '#111827', border: '#E5E7EB', icon: '#F59E0B', Icon: TriangleAlert },
  info: { bg: '#FFFFFF', fg: '#111827', border: '#E5E7EB', icon: '#2563EB', Icon: Info },
};

const SHOW_MS = 3200;
const HIDDEN_Y = -120;

/** The mounted provider's API, so code outside React (services, sockets) can raise toasts too. */
let active: ToastApi | null = null;

/** App-wide toasts: `toast.success('Saved')`. Does nothing before the provider mounts. */
export const toast = {
  success: (message: string) => active?.success(message),
  error: (message: string) => active?.error(message),
  warning: (message: string) => active?.warning(message),
  info: (message: string) => active?.info(message),
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<{ id: number; message: string; tone: ToastTone } | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const offset = useRef(new Animated.Value(HIDDEN_Y)).current;
  const counter = useRef(0);

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    counter.current += 1;
    setCurrent({ id: counter.current, message, tone });
  }, []);

  const hide = useCallback(
    (id: number) => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(offset, { toValue: HIDDEN_Y, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setCurrent((shown) => (shown?.id === id ? null : shown));
      });
    },
    [opacity, offset],
  );

  useEffect(() => {
    if (!current) return undefined;
    opacity.setValue(0);
    offset.setValue(HIDDEN_Y);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 6, speed: 14 }),
    ]).start();
    const timer = setTimeout(() => hide(current.id), SHOW_MS);
    return () => clearTimeout(timer);
  }, [current, opacity, offset, hide]);

  // Swipe up to dismiss.
  const currentId = useRef<number | null>(null);
  currentId.current = current?.id ?? null;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 6,
        onPanResponderMove: (_event, gesture) => offset.setValue(Math.min(0, gesture.dy)),
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy < -24 && currentId.current !== null) hide(currentId.current);
          else Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [offset, hide],
  );

  const showError = useCallback((code: LocalErrorCode | null | undefined) => show(errorMessage(code), 'error'), [show]);
  const value = useMemo<ToastApi>(
    () => ({
      show,
      showError,
      success: (message) => show(message, 'success'),
      error: (message) => show(message, 'error'),
      warning: (message) => show(message, 'warning'),
      info: (message) => show(message, 'info'),
    }),
    [show, showError],
  );

  useEffect(() => {
    active = value;
    return () => {
      if (active === value) active = null;
    };
  }, [value]);

  const tone = current ? TONES[current.tone] : null;
  return (
    <ToastContext.Provider value={value}>
      {children}
      {current && tone ? (
        <Animated.View pointerEvents="box-none" style={[styles.host, { top: insets.top + 8, opacity, transform: [{ translateY: offset }] }]}>
          <Pressable accessibilityRole="alert" accessibilityLiveRegion="polite" onPress={() => hide(current.id)} {...pan.panHandlers}>
            <View style={[styles.toast, { backgroundColor: tone.bg, borderColor: tone.border }]}>
              <tone.Icon size={20} color={tone.icon} />
              <MediumText fontSize={15} color={tone.fg} style={styles.message}>
                {current.message}
              </MediumText>
            </View>
          </Pressable>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 14, right: 14, alignItems: 'center', zIndex: 1000 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 13,
    maxWidth: 520,
    minWidth: 200,
  },
  message: { flexShrink: 1 },
});

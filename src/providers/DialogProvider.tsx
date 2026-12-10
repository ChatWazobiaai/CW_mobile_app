import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { BUTTON_HEIGHT } from "@/components/ui/Button";
import { Glass } from "@/components/ui/Glass";
import { BoldText, RegularText } from "@/components/ui/Text";
import { colors, fontFamily, radius, inputLetterSpacing } from "@/theme";

export type DialogActionStyle = "default" | "destructive" | "cancel";

export interface DialogAction {
  label: string;
  style?: DialogActionStyle;
  icon?: React.ReactNode;
  /** Receives the text field's value when the dialog has one. */
  onPress?: (value: string) => void;
}

export interface DialogOptions {
  title: string;
  message?: string;
  /** Adds a single-line text field, for example to rename something. */
  input?: { placeholder: string; defaultValue?: string; maxLength?: number };
  actions: DialogAction[];
}

interface DialogApi {
  /** Opens a bottom sheet in place of a system alert. Cancel actions are placed last. */
  show: (options: DialogOptions) => void;
  /** Shortcut for the common "are you sure?" sheet with a destructive confirm and a cancel. */
  confirm: (options: {
    title: string;
    message?: string;
    confirmLabel: string;
    onConfirm: () => void;
  }) => void;
}

const DialogContext = createContext<DialogApi | null>(null);

const OFFSCREEN = 600;
const DISMISS_DISTANCE = 90;

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [dialog, setDialog] = useState<DialogOptions | null>(null);
  const backdrop = useRef(new Animated.Value(0)).current;
  const offset = useRef(new Animated.Value(OFFSCREEN)).current;
  const closing = useRef(false);
  const [text, setText] = useState("");

  const show = useCallback(
    (options: DialogOptions) => {
      closing.current = false;
      backdrop.setValue(0);
      offset.setValue(OFFSCREEN);
      setText(options.input?.defaultValue ?? "");
      setDialog(options);
    },
    [backdrop, offset],
  );

  const confirm = useCallback<DialogApi["confirm"]>(
    ({ title, message, confirmLabel, onConfirm }) =>
      show({
        title,
        message,
        actions: [
          { label: confirmLabel, style: "destructive", onPress: onConfirm },
          { label: t("common.cancel"), style: "cancel" },
        ],
      }),
    [show, t],
  );

  useEffect(() => {
    if (!dialog) return;
    Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(offset, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [dialog, backdrop, offset]);

  /** Slides the sheet away, then runs the chosen action once it is gone. */
  const close = useCallback(
    (after?: () => void) => {
      if (closing.current) return;
      closing.current = true;
      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 0,
          duration: 160,
          useNativeDriver: true,
        }),
        Animated.timing(offset, {
          toValue: OFFSCREEN,
          duration: 200,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        setDialog(null);
        after?.();
      });
    },
    [backdrop, offset],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_event, gesture) =>
          offset.setValue(Math.max(0, gesture.dy)),
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy > DISMISS_DISTANCE || gesture.vy > 1.2) close();
          else
            Animated.spring(offset, {
              toValue: 0,
              useNativeDriver: true,
              bounciness: 4,
            }).start();
        },
      }),
    [offset, close],
  );

  const value = useMemo(() => ({ show, confirm }), [show, confirm]);

  const actions = dialog
    ? [
        ...dialog.actions.filter((action) => action.style !== "cancel"),
        ...dialog.actions.filter((action) => action.style === "cancel"),
      ]
    : [];

  return (
    <DialogContext.Provider value={value}>
      {children}
      <Modal
        visible={dialog !== null}
        transparent
        animationType="none"
        onRequestClose={() => close()}
        statusBarTranslucent
      >
        <View style={styles.root}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              styles.backdrop,
              { opacity: backdrop },
            ]}
          >
            <Pressable
              accessibilityLabel={t("common.close")}
              style={StyleSheet.absoluteFill}
              onPress={() => close()}
            />
          </Animated.View>
          {dialog ? (
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : undefined}
              pointerEvents="box-none"
            >
              <Animated.View
                {...pan.panHandlers}
                accessibilityViewIsModal
                style={[
                  styles.sheetWrap,
                  {
                    paddingBottom: insets.bottom + 12,
                    transform: [{ translateY: offset }],
                  },
                ]}
              >
                <Glass tone="dark" style={styles.sheet}>
                  <View style={styles.grabber} />
                  <View style={styles.header}>
                    <BoldText
                      fontSize={19}
                      color={colors.white}
                      accessibilityRole="header"
                    >
                      {dialog.title}
                    </BoldText>
                    {dialog.message ? (
                      <RegularText
                        fontSize={15}
                        color={colors.grayLight}
                        style={styles.message}
                      >
                        {dialog.message}
                      </RegularText>
                    ) : null}
                  </View>
                  {dialog.input ? (
                    <TextInput
                      autoFocus
                      allowFontScaling={false}
                      value={text}
                      onChangeText={setText}
                      placeholder={dialog.input.placeholder}
                      placeholderTextColor={colors.gray}
                      selectionColor={colors.white}
                      maxLength={dialog.input.maxLength ?? 60}
                      returnKeyType="done"
                      style={styles.input}
                    />
                  ) : null}
                  <View style={styles.actions}>
                    {actions.map((action) => {
                      const tone = action.style ?? "default";
                      const fg =
                        tone === "destructive" ? colors.black : colors.white;
                      return (
                        <Pressable
                          key={action.label}
                          accessibilityRole="button"
                          accessibilityLabel={action.label}
                          onPress={() => {
                            const value = text.trim();
                            close(
                              action.onPress
                                ? () => action.onPress?.(value)
                                : undefined,
                            );
                          }}
                          style={({ pressed }) => [
                            styles.action,
                            actionStyles[tone],
                            pressed ? styles.pressed : null,
                          ]}
                        >
                          {action.icon ? (
                            <View style={styles.icon}>{action.icon}</View>
                          ) : null}
                          <BoldText fontSize={16} color={fg}>
                            {action.label}
                          </BoldText>
                        </Pressable>
                      );
                    })}
                  </View>
                </Glass>
              </Animated.View>
            </KeyboardAvoidingView>
          ) : null}
        </View>
      </Modal>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogApi {
  const context = useContext(DialogContext);
  if (!context) throw new Error("useDialog must be used inside DialogProvider");
  return context;
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: { backgroundColor: colors.overlay },
  sheetWrap: { paddingHorizontal: 10 },
  sheet: {
    borderRadius: radius.xl,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 18,
    gap: 18,
  },
  grabber: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.gray65,
  },
  header: { gap: 6, paddingHorizontal: 4 },
  message: { lineHeight: 21 },
  actions: { gap: 10 },
  input: {
    minHeight: 50,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputFill,
    paddingHorizontal: 16,
    color: colors.white,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    letterSpacing: inputLetterSpacing,
  },
  action: {
    height: BUTTON_HEIGHT,
    maxHeight: BUTTON_HEIGHT,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  icon: { width: 20, alignItems: "center" },
  pressed: { opacity: 0.8 },
});

/** Destructive is the strongest surface (solid white); cancel is the quietest (outline only). */
const actionStyles = StyleSheet.create({
  default: { backgroundColor: colors.cardStrong, borderColor: colors.border },
  destructive: { backgroundColor: colors.white, borderColor: colors.white },
  cancel: { backgroundColor: colors.transparent, borderColor: colors.border },
});

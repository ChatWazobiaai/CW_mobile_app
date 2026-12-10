import { Send } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { colors, fontFamily, radius, inputLetterSpacing } from '@/theme';

interface ComposerProps {
  value: string;
  onChangeText: (value: string) => void;
  onSend: () => void;
  placeholder: string;
  sendLabel: string;
  busy?: boolean;
  left?: ReactNode;
  /** Shown in place of the send button while the field is empty. */
  idleAction?: ReactNode;
  tone?: 'light' | 'dark';
  maxLength?: number;
  /** Enables sending without text, for example when attachments are waiting. */
  canSendEmpty?: boolean;
}

/** Message input bar with the round send button from the chat reference. */
export function Composer({
  value,
  onChangeText,
  onSend,
  placeholder,
  sendLabel,
  busy = false,
  left,
  idleAction,
  tone = 'dark',
  maxLength = 4000,
  canSendEmpty = false,
}: ComposerProps) {
  const hasText = value.trim().length > 0 || canSendEmpty;
  const light = tone === 'light';
  return (
    <View style={styles.row}>
      <View style={[styles.field, light ? styles.fieldLight : null]}>
        {left}
        <TextInput
          allowFontScaling={false}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.gray}
          selectionColor={light ? colors.black : colors.white}
          multiline
          maxLength={maxLength}
          style={[styles.input, { color: light ? colors.black : colors.white }]}
        />
      </View>
      {!hasText && idleAction ? (
        idleAction
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sendLabel}
          disabled={!hasText || busy}
          onPress={onSend}
          style={({ pressed }) => [
            styles.send,
            light ? styles.sendLight : null,
            { opacity: !hasText ? 0.5 : pressed ? 0.8 : 1 },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={light ? colors.white : colors.black} />
          ) : (
            <Send size={20} color={light ? colors.white : colors.black} />
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    paddingHorizontal: 16,
    minHeight: 50,
    maxHeight: 140,
  },
  fieldLight: { backgroundColor: colors.pureWhite },
  input: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    fontStyle: 'normal',
    letterSpacing: inputLetterSpacing,
    paddingTop: 14,
    paddingBottom: 14,
  },
  send: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendLight: { backgroundColor: colors.black },
});

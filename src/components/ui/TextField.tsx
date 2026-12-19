import { Eye, EyeOff } from 'lucide-react-native';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fontFamily, radius, inputLetterSpacing } from '@/theme';

import { MediumText, RegularText } from './Text';

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  left?: React.ReactNode;
}

/** Outlined input with the label chip sitting on the top border. */
export function TextField({ label, error, left, style, onFocus, onBlur, secureTextEntry, ...rest }: TextFieldProps) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  // Secret fields get an eye to show what is being typed.
  const [revealed, setRevealed] = useState(false);
  const borderColor = error ? colors.white : focused ? colors.primary : colors.gray65;
  return (
    <View style={styles.wrap}>
      <View style={[styles.box, { borderColor }]}>
        <View style={styles.chip}>
          <MediumText fontSize={13} color={error ? colors.white : focused ? colors.primary : colors.gray}>
            {label}
          </MediumText>
        </View>
        {left}
        <TextInput
          allowFontScaling={false}
          placeholderTextColor={colors.gray65}
          selectionColor={colors.primary}
          {...rest}
          secureTextEntry={Boolean(secureTextEntry) && !revealed}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, style]}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(revealed ? 'common.hideText' : 'common.showText')}
            hitSlop={10}
            onPress={() => setRevealed((value) => !value)}
            style={styles.eye}
          >
            {revealed ? <EyeOff size={20} color={colors.gray} /> : <Eye size={20} color={colors.gray} />}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <RegularText fontSize={13} color={colors.white} style={styles.error}>
          {error}
        </RegularText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.7,
    borderRadius: radius.lg,
    backgroundColor: colors.inputFill,
    paddingHorizontal: 16,
    minHeight: 64,
  },
  chip: {
    position: 'absolute',
    top: -11,
    left: 14,
    backgroundColor: colors.black,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
  },
  input: {
    flex: 1,
    color: colors.white,
    fontFamily: fontFamily.medium,
    fontSize: 17,
    fontStyle: 'normal',
    letterSpacing: inputLetterSpacing,
    paddingVertical: 18,
  },
  error: { marginTop: 6, marginLeft: 4 },
  eye: { paddingLeft: 10, paddingVertical: 8 },
});

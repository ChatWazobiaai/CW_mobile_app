import { Search, X } from 'lucide-react-native';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { colors, fontFamily, radius, inputLetterSpacing } from '@/theme';

interface SearchFieldProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  clearLabel: string;
  light?: boolean;
}

export function SearchField({ value, onChangeText, placeholder, clearLabel, light = false }: SearchFieldProps) {
  const tint = light ? colors.black : colors.white;
  return (
    <View style={[styles.box, light ? styles.boxLight : null]}>
      <Search size={18} color={colors.gray} />
      <TextInput
        allowFontScaling={false}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.gray}
        selectionColor={colors.primary}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        style={[styles.input, { color: tint }]}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel={clearLabel} hitSlop={10} onPress={() => onChangeText('')}>
          <X size={18} color={colors.gray} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  boxLight: { backgroundColor: colors.pureWhite },
  input: { flex: 1, fontFamily: fontFamily.medium, fontSize: 16, fontStyle: 'normal', letterSpacing: inputLetterSpacing, paddingVertical: 12 },
});

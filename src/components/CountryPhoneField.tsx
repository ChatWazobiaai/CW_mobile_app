import { ChevronDown, Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { MediumText, RegularText, Sheet } from '@/components/ui';
import { colors, radius } from '@/theme';
import { fontFamily } from '@/theme/typography';
import { COUNTRIES, flagOf, type Country } from '@/utils/countries';

interface CountryPhoneFieldProps {
  country: Country;
  onCountryChange: (country: Country) => void;
  value: string;
  onChangeText: (value: string) => void;
  error?: string | null;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
}

/** Country (flag and code) on the left, the local number on the right. */
export function CountryPhoneField({ country, onCountryChange, value, onChangeText, error, onSubmitEditing, autoFocus }: CountryPhoneFieldProps) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/^\+/, '');
    if (!needle) return COUNTRIES;
    return COUNTRIES.filter((item) => item.name.toLowerCase().includes(needle) || item.dial.startsWith(needle) || item.code.toLowerCase() === needle);
  }, [query]);

  const borderColor = error ? colors.white : focused ? colors.primary : colors.gray65;

  return (
    <View style={styles.wrap}>
      <MediumText fontSize={13} color={colors.gray}>
        {t('auth.phoneLabel')}
      </MediumText>
      <View style={[styles.box, { borderColor }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('auth.countryPick', { country: country.name, dial: country.dial })}
          onPress={() => {
            setQuery('');
            setPicking(true);
          }}
          style={({ pressed }) => [styles.country, { opacity: pressed ? 0.7 : 1 }]}
        >
          <RegularText fontSize={22}>{flagOf(country.code)}</RegularText>
          <MediumText fontSize={16}>+{country.dial}</MediumText>
          <ChevronDown size={16} color={colors.gray} />
        </Pressable>
        <View style={styles.divider} />
        <TextInput
          value={value}
          onChangeText={(text) => onChangeText(text.replace(/[^\d\s-]/g, ''))}
          placeholder={country.code === 'NG' ? '801 234 5678' : t('auth.localNumber')}
          placeholderTextColor={colors.gray}
          keyboardType="phone-pad"
          autoComplete="tel-national"
          textContentType="telephoneNumber"
          maxLength={18}
          returnKeyType="done"
          onSubmitEditing={onSubmitEditing}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
          accessibilityLabel={t('auth.phoneLabel')}
        />
      </View>
      {error ? (
        <RegularText fontSize={13} color={colors.white} accessibilityLiveRegion="polite">
          {error}
        </RegularText>
      ) : null}

      <Sheet visible={picking} onClose={() => setPicking(false)} closeLabel={t('common.close')}>
        <View style={styles.sheet}>
          <View style={styles.search}>
            <Search size={16} color={colors.gray} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('auth.countrySearch')}
              placeholderTextColor={colors.gray}
              style={styles.searchInput}
              autoCorrect={false}
              accessibilityLabel={t('auth.countrySearch')}
            />
          </View>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {shown.map((item) => (
              <Pressable
                key={item.code}
                accessibilityRole="button"
                accessibilityState={{ selected: item.code === country.code }}
                onPress={() => {
                  onCountryChange(item);
                  setPicking(false);
                }}
                style={({ pressed }) => [styles.row, item.code === country.code ? styles.rowOn : null, { opacity: pressed ? 0.7 : 1 }]}
              >
                <RegularText fontSize={22}>{flagOf(item.code)}</RegularText>
                <MediumText fontSize={15} style={styles.flex} numberOfLines={1}>
                  {item.name}
                </MediumText>
                <RegularText fontSize={15} color={colors.gray}>
                  +{item.dial}
                </RegularText>
              </Pressable>
            ))}
            {shown.length === 0 ? (
              <RegularText fontSize={13} color={colors.gray} center style={styles.empty}>
                {t('auth.countryNone')}
              </RegularText>
            ) : null}
          </ScrollView>
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 8 },
  box: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, minHeight: 56 },
  country: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, alignSelf: 'stretch' },
  divider: { width: 1, alignSelf: 'stretch', marginVertical: 12, backgroundColor: colors.gray65 },
  input: { flex: 1, color: colors.white, fontFamily: fontFamily.medium, fontSize: 17, paddingHorizontal: 14, paddingVertical: 14 },
  sheet: { gap: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: colors.white, fontFamily: fontFamily.regular, fontSize: 15, paddingVertical: 10 },
  list: { maxHeight: 420 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderRadius: radius.md },
  rowOn: { backgroundColor: colors.card },
  empty: { paddingVertical: 16 },
});

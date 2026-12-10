import { getLocales } from 'expo-localization';

export interface Country {
  /** ISO 3166 code, e.g. NG. */
  code: string;
  name: string;
  /** Calling code without "+". */
  dial: string;
  /** Local numbers start with a 0 that is dropped after the country code (080… → +234 80…). */
  trunkZero: boolean;
  /** National number length range, for a quick check. */
  min: number;
  max: number;
}

/** A flag emoji from the country code. */
export const flagOf = (code: string): string =>
  String.fromCodePoint(...[...code.toUpperCase()].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));

const c = (code: string, name: string, dial: string, trunkZero: boolean, min: number, max = min): Country => ({ code, name, dial, trunkZero, min, max });

/** Nigeria first, then Africa, then the rest, alphabetically within each. */
export const COUNTRIES: Country[] = [
  c('NG', 'Nigeria', '234', true, 10),
  ...[
    c('DZ', 'Algeria', '213', true, 9),
    c('AO', 'Angola', '244', false, 9),
    c('BJ', 'Benin', '229', false, 8, 10),
    c('BW', 'Botswana', '267', false, 7, 8),
    c('BF', 'Burkina Faso', '226', false, 8),
    c('BI', 'Burundi', '257', false, 8),
    c('CM', 'Cameroon', '237', false, 9),
    c('CV', 'Cape Verde', '238', false, 7),
    c('CF', 'Central African Republic', '236', false, 8),
    c('TD', 'Chad', '235', false, 8),
    c('CD', 'Congo (DRC)', '243', true, 9),
    c('CG', 'Congo', '242', false, 9),
    c('CI', 'Côte d’Ivoire', '225', false, 10),
    c('EG', 'Egypt', '20', true, 10),
    c('ET', 'Ethiopia', '251', true, 9),
    c('GA', 'Gabon', '241', false, 7, 8),
    c('GM', 'Gambia', '220', false, 7),
    c('GH', 'Ghana', '233', true, 9),
    c('GN', 'Guinea', '224', false, 9),
    c('KE', 'Kenya', '254', true, 9),
    c('LR', 'Liberia', '231', true, 7, 9),
    c('LY', 'Libya', '218', true, 9),
    c('MW', 'Malawi', '265', true, 9),
    c('ML', 'Mali', '223', false, 8),
    c('MA', 'Morocco', '212', true, 9),
    c('MZ', 'Mozambique', '258', false, 9),
    c('NA', 'Namibia', '264', true, 9),
    c('NE', 'Niger', '227', false, 8),
    c('RW', 'Rwanda', '250', true, 9),
    c('SN', 'Senegal', '221', false, 9),
    c('SL', 'Sierra Leone', '232', true, 8),
    c('SO', 'Somalia', '252', true, 8, 9),
    c('ZA', 'South Africa', '27', true, 9),
    c('SS', 'South Sudan', '211', true, 9),
    c('SD', 'Sudan', '249', true, 9),
    c('TZ', 'Tanzania', '255', true, 9),
    c('TG', 'Togo', '228', false, 8),
    c('TN', 'Tunisia', '216', false, 8),
    c('UG', 'Uganda', '256', true, 9),
    c('ZM', 'Zambia', '260', true, 9),
    c('ZW', 'Zimbabwe', '263', true, 9),
  ],
  ...[
    c('AU', 'Australia', '61', true, 9),
    c('AT', 'Austria', '43', true, 10, 13),
    c('BE', 'Belgium', '32', true, 8, 9),
    c('BR', 'Brazil', '55', true, 10, 11),
    c('CA', 'Canada', '1', false, 10),
    c('CN', 'China', '86', true, 11),
    c('DK', 'Denmark', '45', false, 8),
    c('FI', 'Finland', '358', true, 9, 10),
    c('FR', 'France', '33', true, 9),
    c('DE', 'Germany', '49', true, 10, 11),
    c('IN', 'India', '91', true, 10),
    c('IE', 'Ireland', '353', true, 9),
    c('IT', 'Italy', '39', false, 9, 10),
    c('JM', 'Jamaica', '1', false, 10),
    c('JP', 'Japan', '81', true, 10),
    c('MY', 'Malaysia', '60', true, 9, 10),
    c('NL', 'Netherlands', '31', true, 9),
    c('NZ', 'New Zealand', '64', true, 8, 10),
    c('NO', 'Norway', '47', false, 8),
    c('PK', 'Pakistan', '92', true, 10),
    c('PH', 'Philippines', '63', true, 10),
    c('PL', 'Poland', '48', false, 9),
    c('PT', 'Portugal', '351', false, 9),
    c('QA', 'Qatar', '974', false, 8),
    c('SA', 'Saudi Arabia', '966', true, 9),
    c('SG', 'Singapore', '65', false, 8),
    c('ES', 'Spain', '34', false, 9),
    c('SE', 'Sweden', '46', true, 9),
    c('CH', 'Switzerland', '41', true, 9),
    c('TT', 'Trinidad and Tobago', '1', false, 10),
    c('TR', 'Türkiye', '90', true, 10),
    c('AE', 'United Arab Emirates', '971', true, 9),
    c('GB', 'United Kingdom', '44', true, 10),
    c('US', 'United States', '1', false, 10),
  ],
];

/** The phone's own region when we know it, else Nigeria. */
export function defaultCountry(): Country {
  const region = getLocales()[0]?.regionCode?.toUpperCase();
  return COUNTRIES.find((country) => country.code === region) ?? COUNTRIES[0]!;
}

/** Digits of the local number, without a leading 0 where the country drops it. */
export function nationalDigits(country: Country, typed: string): string {
  const digits = typed.replace(/\D/g, '');
  return country.trunkZero ? digits.replace(/^0+/, '') : digits;
}

/** "+2348012345678" from Nigeria and "08012345678". */
export const toE164 = (country: Country, typed: string): string => `+${country.dial}${nationalDigits(country, typed)}`;

export function isPlausible(country: Country, typed: string): boolean {
  const length = nationalDigits(country, typed).length;
  return length >= country.min && length <= country.max;
}

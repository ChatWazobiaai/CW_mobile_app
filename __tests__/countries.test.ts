import { COUNTRIES, isPlausible, nationalDigits, toE164 } from '@/utils/countries';

const nigeria = COUNTRIES.find((country) => country.code === 'NG')!;
const unitedStates = COUNTRIES.find((country) => country.code === 'US')!;

describe('phone numbers', () => {
  it('drops the leading 0 where the country does', () => {
    expect(nationalDigits(nigeria, '0801 234 5678')).toBe('8012345678');
    expect(toE164(nigeria, '08012345678')).toBe('+2348012345678');
  });
  it('keeps the digits as typed where there is no leading 0', () => {
    expect(toE164(unitedStates, '(212) 555-0100')).toBe('+12125550100');
  });
  it('checks the length for the country', () => {
    expect(isPlausible(nigeria, '08012345678')).toBe(true);
    expect(isPlausible(nigeria, '0801')).toBe(false);
  });
  it('has one entry per country code', () => {
    const codes = COUNTRIES.map((country) => country.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

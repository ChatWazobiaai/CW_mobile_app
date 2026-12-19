import { cleanCoinInput, formatCoins, parseCoins } from '@/utils/coins';

describe('cleanCoinInput', () => {
  it('keeps digits and a single decimal point', () => {
    expect(cleanCoinInput('12a3')).toBe('123');
    expect(cleanCoinInput('1.2.3')).toBe('1.23');
  });
  it('treats a comma as the decimal point', () => {
    expect(cleanCoinInput('4,5')).toBe('4.5');
  });
  it('allows at most two decimals', () => {
    expect(cleanCoinInput('1.999')).toBe('1.99');
  });
  it('drops leading zeros but keeps 0 before a point', () => {
    expect(cleanCoinInput('007')).toBe('7');
    expect(cleanCoinInput('.5')).toBe('0.5');
  });
});

describe('parseCoins', () => {
  it('reads amounts, rounded to hundredths', () => {
    expect(parseCoins('12')).toBe(12);
    expect(parseCoins('0.505')).toBe(0.51);
  });
  it('refuses empty or unusable input', () => {
    expect(parseCoins('')).toBeNull();
    expect(parseCoins('.')).toBeNull();
    expect(parseCoins('abc')).toBeNull();
  });
});

describe('formatCoins', () => {
  it('shows no trailing zeros and at most two decimals', () => {
    expect(formatCoins(12, 'en')).toBe('12');
    expect(formatCoins(0.5, 'en')).toBe('0.5');
    expect(formatCoins(1.234, 'en')).toBe('1.23');
  });
});

/** Coins (CWC) move in hundredths: 0.01 is the smallest amount. */

/** Keeps what was typed to digits and one decimal point (a comma counts as one), at most two decimals. */
export function cleanCoinInput(text: string): string {
  const normalized = text.replace(',', '.').replace(/[^0-9.]/g, '');
  const [whole = '', ...rest] = normalized.split('.');
  if (rest.length === 0) return whole.replace(/^0+(?=\d)/, '');
  return `${whole.replace(/^0+(?=\d)/, '') || '0'}.${rest.join('').slice(0, 2)}`;
}

/** The amount typed, or null when it is not a usable number. */
export function parseCoins(text: string): number | null {
  if (!text || text === '.') return null;
  const value = Number(text);
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

/** 12, 0.5, 0.05: no trailing zeros, at most two decimals, in the reader's number style. */
export function formatCoins(value: number, locale?: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(Math.round(value * 100) / 100);
}

export const MIN_COINS = 0.01;

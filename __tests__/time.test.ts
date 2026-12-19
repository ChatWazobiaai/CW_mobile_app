import i18n from '@/i18n';
import { formatDay, formatDuration, isSameDay } from '@/utils/time';

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('formatDuration', () => {
  it('writes m:ss, and h:mm:ss past an hour', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65_000)).toBe('1:05');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
  });
  it('never goes below zero', () => {
    expect(formatDuration(-5000)).toBe('0:00');
  });
});

describe('days', () => {
  it('says Today and Yesterday', () => {
    expect(formatDay(Date.now())).toBe(i18n.t('common.today'));
    expect(formatDay(Date.now() - 86_400_000)).toBe(i18n.t('common.yesterday'));
  });
  it('compares calendar days, not 24-hour spans', () => {
    const morning = new Date(2026, 11, 19, 0, 5).getTime();
    const night = new Date(2026, 11, 19, 23, 55).getTime();
    expect(isSameDay(morning, night)).toBe(true);
    expect(isSameDay(night, night + 10 * 60_000)).toBe(false);
  });
});

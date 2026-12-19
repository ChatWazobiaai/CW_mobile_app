import { levelFromDecibels, resample } from '@/utils/waveform';

describe('voice note waveform', () => {
  it('turns meter readings into bar heights between 0.06 and 1', () => {
    expect(levelFromDecibels(0)).toBe(1);
    expect(levelFromDecibels(-160)).toBe(0.06);
    expect(levelFromDecibels(undefined)).toBe(0.08);
  });
  it('resamples to exactly the number of bars, keeping peaks', () => {
    const bars = resample([0.1, 0.9, 0.2, 0.3], 2);
    expect(bars).toEqual([0.9, 0.3]);
    expect(resample([], 5)).toHaveLength(5);
    expect(resample([0.5], 4)).toHaveLength(4);
  });
});

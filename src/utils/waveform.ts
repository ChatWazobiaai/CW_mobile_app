/** Converts a dBFS meter reading (about -160..0) to a 0..1 bar height. */
export function levelFromDecibels(decibels: number | undefined): number {
  if (decibels === undefined || !Number.isFinite(decibels)) return 0.08;
  const floor = -55;
  const clamped = Math.min(0, Math.max(floor, decibels));
  return Math.max(0.06, (clamped - floor) / -floor);
}

/** Reduces (or stretches) samples to exactly `bars` values, keeping the peaks. */
export function resample(samples: number[], bars: number): number[] {
  if (samples.length === 0) return Array.from({ length: bars }, () => 0.12);
  const result: number[] = [];
  for (let index = 0; index < bars; index += 1) {
    const from = Math.floor((index * samples.length) / bars);
    const to = Math.max(from + 1, Math.floor(((index + 1) * samples.length) / bars));
    let peak = 0;
    for (let cursor = from; cursor < to && cursor < samples.length; cursor += 1) {
      peak = Math.max(peak, samples[cursor] ?? 0);
    }
    result.push(Number(Math.min(1, Math.max(0.06, peak)).toFixed(3)));
  }
  return result;
}

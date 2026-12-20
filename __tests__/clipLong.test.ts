import { clipLong } from '@/utils/clipLong';

describe('clipLong', () => {
  it('leaves short messages whole', () => {
    expect(clipLong('Hello there')).toBeNull();
    expect(clipLong('word '.repeat(79))).toBeNull();
  });
  it('cuts at 80 words or 400 letters', () => {
    expect(clipLong('go '.repeat(81))).not.toBeNull();
    expect(clipLong('a'.repeat(401))).not.toBeNull();
    expect(clipLong('go '.repeat(81))!.split(' ')).toHaveLength(60);
  });
  it('cuts a long message at a word, under 300 characters', () => {
    const text = 'Lagos traffic today '.repeat(40);
    const head = clipLong(text)!;
    expect(head.length).toBeLessThanOrEqual(300);
    expect(text.startsWith(head)).toBe(true);
    expect(head.endsWith(' ')).toBe(false);
  });
  it('cuts a message with many lines after eight', () => {
    const text = Array.from({ length: 20 }, (_, index) => `line ${index + 1}`).join('\n');
    expect(clipLong(text)!.split('\n')).toHaveLength(8);
  });
});

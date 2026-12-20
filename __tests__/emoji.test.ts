import { emojiOnly } from '@/components/chat/AnimatedEmoji';

describe('emojiOnly', () => {
  it('picks out messages that are only emoji', () => {
    expect(emojiOnly('😂')).toEqual(['😂']);
    expect(emojiOnly(' 🔥 🔥 ')).toEqual(['🔥', '🔥']);
  });
  it('keeps skin tones, joined emoji and flags whole', () => {
    expect(emojiOnly('👍🏾')).toEqual(['👍🏾']);
    expect(emojiOnly('👩‍👩‍👧')).toEqual(['👩‍👩‍👧']);
    expect(emojiOnly('🇳🇬')).toEqual(['🇳🇬']);
    expect(emojiOnly('❤️')).toEqual(['❤️']);
  });
  it('leaves messages with words, or too many emoji, as normal text', () => {
    expect(emojiOnly('lol 😂')).toBeNull();
    expect(emojiOnly('hello')).toBeNull();
    expect(emojiOnly('')).toBeNull();
    expect(emojiOnly('😂😂😂😂😂😂😂')).toBeNull();
  });
});

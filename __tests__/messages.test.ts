import i18n from '@/i18n';
import type { Message } from '@/types/shared';
import { messagePreview, peerIdOf } from '@/utils/messages';

const base = { text: 'Hello', type: 'text' } as unknown as Message;
const message = (extra: Partial<Message>) => ({ ...base, ...extra }) as Message;

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('messagePreview', () => {
  it('shows the text of a text message', () => {
    expect(messagePreview(base)).toBe('Hello');
  });
  it('says what other kinds of message are', () => {
    expect(messagePreview(message({ type: 'voice' }))).toBe(i18n.t('chats.voiceNote'));
    expect(messagePreview(message({ deleteTrue: true }))).toBe(i18n.t('chats.deletedMessage'));
    expect(messagePreview(message({ type: 'image', text: '' }))).toBe(i18n.t('chats.photo'));
  });
  it('names the person on a shared contact', () => {
    const card = { name: 'Ngozi', phoneNumber: '+2348012345678', userId: null, profilePictureUrl: null };
    expect(messagePreview(message({ contactCard: card }))).toContain('Ngozi');
  });
  it('is empty when there is no message', () => {
    expect(messagePreview(null)).toBe('');
  });
});

describe('peerIdOf', () => {
  const me = 'a'.repeat(24);
  const them = 'b'.repeat(24);
  it('finds the other person in either half of the chat id', () => {
    expect(peerIdOf(me + them, me)).toBe(them);
    expect(peerIdOf(them + me, me)).toBe(them);
  });
  it('gives nothing for group ids or chats I am not in', () => {
    expect(peerIdOf(`g${'c'.repeat(24)}`, me)).toBeNull();
    expect(peerIdOf('c'.repeat(24) + them, me)).toBeNull();
  });
});

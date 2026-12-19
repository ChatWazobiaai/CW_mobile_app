import i18n from '@/i18n';
import type { Message } from '@/types/shared';

/** One-line description of a message for lists and reply previews. */
export function messagePreview(message: Message | null): string {
  if (!message) return '';
  if (message.deleteTrue) return i18n.t('chats.deletedMessage');
  if (message.type === 'voice') return i18n.t('chats.voiceNote');
  if (message.contactCard) return i18n.t('chat.contactPreview', { name: message.contactCard.name });
  if (message.viewOnce) return i18n.t(message.type === 'video' ? 'chats.viewOnceVideo' : 'chats.viewOncePhoto');
  if (message.type === 'image') return message.text || i18n.t('chats.photo');
  if (message.type === 'video') return message.text || i18n.t('chats.video');
  return message.text;
}

/** The other participant of a two-person conversation id. */
export function peerIdOf(messagesArrayID: string, userId: string): string | null {
  if (messagesArrayID.length !== 48) return null;
  const first = messagesArrayID.slice(0, 24);
  const second = messagesArrayID.slice(24);
  if (first === userId) return second;
  if (second === userId) return first;
  return null;
}

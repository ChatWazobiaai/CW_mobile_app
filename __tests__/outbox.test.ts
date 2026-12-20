import type { Message } from '@/types/shared';

jest.mock('@/services/sounds', () => ({ playSound: jest.fn() }));
jest.mock('@/services/uploads', () => ({ uploadFile: jest.fn() }));
jest.mock('@/services/api', () => ({ api: {} }));
jest.mock('@/services/socket', () => ({ getSocket: () => ({ connected: false }), withAck: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

// Loaded after the mocks above.
const { default: reducer, messagesHydrated, outboxRestored } = require('@/store/slices/messagesSlice') as typeof import('@/store/slices/messagesSlice');

const chat = 'a'.repeat(48);
const message = (messageId: string, timestamp: number, status: Message['status'] = 'sent') =>
  ({ messageId, messagesArrayID: chat, timestamp, status, text: messageId, type: 'text' }) as unknown as Message;
const outgoing = (messageId: string) => ({ payload: { messageId, groupId: chat, type: 'text' as const, message: messageId }, file: null, kind: null });
const empty = () => reducer(undefined, { type: 'init' });

describe('unsent messages after a restart', () => {
  it('come back in their chat, still sending', () => {
    const state = reducer(empty(), outboxRestored([{ message: message('m1', 5, 'pending'), outgoing: outgoing('m1'), failed: false }]));
    expect(state.byConversation[chat]?.map((item) => item.messageId)).toEqual(['m1']);
    expect(state.byConversation[chat]?.[0]?.status).toBe('pending');
    expect(state.outbox.m1?.failed).toBe(false);
  });

  it('are skipped once the chat shows them as sent', () => {
    let state = reducer(empty(), messagesHydrated({ messagesArrayID: chat, messages: [message('m1', 5)], overrides: {} }));
    state = reducer(state, outboxRestored([{ message: message('m1', 5, 'pending'), outgoing: outgoing('m1'), failed: false }]));
    expect(state.outbox.m1).toBeUndefined();
    expect(state.byConversation[chat]?.[0]?.status).toBe('sent');
  });

  it('sit among the saved messages, in time order', () => {
    let state = reducer(empty(), outboxRestored([{ message: message('new', 9, 'pending'), outgoing: outgoing('new'), failed: false }]));
    state = reducer(state, messagesHydrated({ messagesArrayID: chat, messages: [message('old1', 1), message('old2', 2)], overrides: {} }));
    expect(state.byConversation[chat]?.map((item) => item.messageId)).toEqual(['old1', 'old2', 'new']);
  });
});

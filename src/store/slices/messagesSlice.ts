import { playSound } from '@/services/sounds';
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { randomUUID } from 'expo-crypto';

import type { LocalErrorCode } from '@/i18n';
import { api } from '@/services/api';
import { getSocket, withAck } from '@/services/socket';
import { uploadFile, type LocalFile } from '@/services/uploads';
import type { GameInvite, Message, MessageStatusPayload, MessageType, SendMessagePayload, ProfileCard } from '@/types/shared';

import { codeOf, type ThunkConfig } from '../helpers';

const PAGE_SIZE = 50;

/** What is needed to (re)send a message that has not reached the server yet. */
export interface Outgoing {
  payload: SendMessagePayload;
  /** Local file still to upload for voice and image messages. */
  file: LocalFile | null;
  kind: 'voice' | 'image' | 'video' | null;
}

interface MessagesState {
  /** Messages per conversation, oldest first. */
  byConversation: Record<string, Message[]>;
  loading: Record<string, boolean>;
  /** Loading older messages (scrolling up), as opposed to refreshing the newest. */
  loadingOlder: Record<string, boolean>;
  hasMore: Record<string, boolean>;
  errors: Record<string, LocalErrorCode | null>;
  /** Unsent messages by messageId; `failed` marks the ones waiting for a manual retry. */
  outbox: Record<string, Outgoing & { failed: boolean }>;
  /** Per-message translation language chosen by the user, by messageId. */
  languageOverrides: Record<string, string>;
}

const initialState: MessagesState = {
  byConversation: {},
  loading: {},
  loadingOlder: {},
  hasMore: {},
  errors: {},
  outbox: {},
  languageOverrides: {},
};

const byTime = (a: Message, b: Message) => a.timestamp - b.timestamp;

function upsert(state: MessagesState, message: Message): void {
  const list = (state.byConversation[message.messagesArrayID] ??= []);
  const index = list.findIndex((item) => item.messageId === message.messageId);
  if (index >= 0) {
    // Keep the locally known position of a just-sent message so it does not jump.
    list[index] = message;
  } else {
    list.push(message);
  }
  list.sort(byTime);
}

export const fetchMessages = createAsyncThunk<
  { messagesArrayID: string; messages: Message[]; older: boolean },
  { messagesArrayID: string; older?: boolean },
  ThunkConfig & { state: { messages: MessagesState } }
>('messages/fetch', async ({ messagesArrayID, older = false }, { getState, rejectWithValue }) => {
  try {
    const oldest = older ? getState().messages.byConversation[messagesArrayID]?.[0]?.createdAt : undefined;
    const messages = await api.getMessages(messagesArrayID, oldest);
    return { messagesArrayID, messages, older };
  } catch (error) {
    return rejectWithValue(codeOf(error));
  }
});

interface SendArgs {
  messagesArrayID: string;
  senderId: string;
  receiverId: string;
  type: MessageType;
  text?: string;
  file?: LocalFile;
  durationMs?: number;
  waveform?: number[];
  width?: number;
  height?: number;
  repliedMessageId?: string;
  repliedMessage?: string;
  /** Team admins: also post to the parent group. */
  alsoToParent?: boolean;
  gameInvite?: GameInvite;
  /** Share my professional profile; the snapshot shows until the server's copy arrives. */
  profileCard?: ProfileCard;
  /** Photos and videos: the receiver can open it once. */
  viewOnce?: boolean;
  /** A copy of this message; the server takes its content from the original. */
  forward?: Message;
  /** Share a phone contact as a card. */
  contact?: { name: string; phoneNumber: string; userId?: string };
}

function localMessage(args: SendArgs, messageId: string): Message {
  const now = new Date();
  return {
    callLog: null,
    deliveredAt: null,
    readAt: null,
    _id: messageId,
    messageId,
    messagesArrayID: args.messagesArrayID,
    type: args.type,
    text: args.text ?? '',
    senderId: args.senderId,
    receiverId: [args.receiverId],
    status: 'pending',
    reactions: [],
    repliedMessageId: args.repliedMessageId ?? null,
    repliedMessage: args.repliedMessage ?? null,
    fromTeam: null,
    forwarded: Boolean(args.forward),
    gameInvite: args.gameInvite ?? null,
    credits: null,
    profileCard: args.profileCard ?? null,
    contactCard: args.contact ? { name: args.contact.name, phoneNumber: args.contact.phoneNumber, userId: null, profilePictureUrl: null } : null,
    viewOnce: Boolean(args.viewOnce),
    openedBy: [],
    media: args.forward
      ? args.forward.media
      : args.file
      ? {
          url: args.file.uri,
          path: '',
          mimeType: args.file.mimeType,
          size: 0,
          durationMs: args.durationMs ?? null,
          waveform: args.waveform ?? [],
          width: args.width ?? null,
          height: args.height ?? null,
          posterUrl: null,
        }
      : null,
    transcription: null,
    translations: {},
    reactionTrue: false,
    editingTrue: false,
    deleteTrue: false,
    replyTrue: Boolean(args.repliedMessageId),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    timestamp: now.getTime(),
  };
}

/** Uploads any attachment, then delivers the message over the socket. */
async function deliver(outgoing: Outgoing): Promise<Message> {
  let payload = outgoing.payload;
  if (outgoing.file && outgoing.kind && !payload.media?.path) {
    const uploaded = await uploadFile(outgoing.file, outgoing.kind, outgoing.payload.messageId);
    payload = { ...payload, media: { ...payload.media, path: uploaded.path } };
  }
  const sent = await withAck<Message>((ack) => getSocket().emit('sendMessage', payload, ack));
  playSound('messageSend');
  return sent;
}

/** Adds the message to the chat immediately and sends it in the background. */
export const sendMessage = createAsyncThunk<Message, SendArgs, ThunkConfig>(
  'messages/send',
  async (args, { dispatch, rejectWithValue }) => {
    const messageId = randomUUID();
    const outgoing: Outgoing = {
      payload: {
        messageId,
        groupId: args.messagesArrayID,
        type: args.type,
        ...(args.text ? { message: args.text } : {}),
        ...(args.file
          ? {
              media: {
                path: '',
                ...(args.durationMs !== undefined ? { durationMs: Math.round(args.durationMs) } : {}),
                ...(args.waveform ? { waveform: args.waveform } : {}),
                ...(args.width ? { width: args.width } : {}),
                ...(args.height ? { height: args.height } : {}),
              },
            }
          : {}),
        ...(args.repliedMessageId ? { repliedMessageId: args.repliedMessageId } : {}),
        ...(args.alsoToParent ? { alsoToParent: true } : {}),
        ...(args.gameInvite ? { gameInvite: args.gameInvite } : {}),
        ...(args.viewOnce ? { viewOnce: true } : {}),
        ...(args.profileCard ? { shareProfile: true } : {}),
        ...(args.contact ? { shareContact: args.contact } : {}),
        ...(args.forward ? { forward: { messagesArrayID: args.forward.messagesArrayID, messageId: args.forward.messageId } } : {}),
      },
      file: args.forward ? null : args.file ?? null,
      kind: args.type === 'text' || args.forward ? null : args.type,
    };
    dispatch(messagesSlice.actions.messageQueued({ message: localMessage(args, messageId), outgoing }));
    inFlight.add(messageId);
    try {
      return await deliver(outgoing);
    } catch (error) {
      const code = codeOf(error);
      // No connection: it stays "sending" and goes out by itself when the phone is back online.
      if (code !== 'NETWORK') dispatch(messagesSlice.actions.messageFailed(messageId));
      return rejectWithValue(code);
    } finally {
      inFlight.delete(messageId);
    }
  },
);

/** Messages being sent right now, so a flush never sends the same one twice at once. */
const inFlight = new Set<string>();

/**
 * Sends every waiting message, oldest first, once the connection is back (or at launch). Stops at
 * the first network failure, since the rest would fail the same way; others are marked failed.
 */
export const flushOutbox = createAsyncThunk<void, void, ThunkConfig & { state: { messages: MessagesState } }>(
  'messages/flushOutbox',
  async (_, { dispatch, getState }) => {
    if (!getSocket().connected) return;
    const { outbox, byConversation } = getState().messages;
    const times = new Map<string, number>();
    for (const list of Object.values(byConversation)) for (const message of list) if (outbox[message.messageId]) times.set(message.messageId, message.timestamp);
    const waiting = Object.keys(outbox)
      .filter((id) => !outbox[id]!.failed && !inFlight.has(id))
      .sort((a, b) => (times.get(a) ?? 0) - (times.get(b) ?? 0));
    for (const messageId of waiting) {
      const outgoing = getState().messages.outbox[messageId];
      if (!outgoing || outgoing.failed || inFlight.has(messageId)) continue;
      inFlight.add(messageId);
      try {
        dispatch(messagesSlice.actions.messageReceived(await deliver(outgoing)));
      } catch (error) {
        if (codeOf(error) === 'NETWORK') return;
        dispatch(messagesSlice.actions.messageFailed(messageId));
      } finally {
        inFlight.delete(messageId);
      }
    }
  },
);

export const retryMessage = createAsyncThunk<Message, string, ThunkConfig & { state: { messages: MessagesState } }>(
  'messages/retry',
  async (messageId, { dispatch, getState, rejectWithValue }) => {
    const outgoing = getState().messages.outbox[messageId];
    if (!outgoing) return rejectWithValue('MESSAGE_NOT_FOUND');
    if (inFlight.has(messageId)) return rejectWithValue('NETWORK');
    dispatch(messagesSlice.actions.messageRetrying(messageId));
    inFlight.add(messageId);
    try {
      return await deliver(outgoing);
    } catch (error) {
      dispatch(messagesSlice.actions.messageFailed(messageId));
      return rejectWithValue(codeOf(error));
    } finally {
      inFlight.delete(messageId);
    }
  },
);

const messagesSlice = createSlice({
  name: 'messages',
  initialState,
  reducers: {
    messageQueued(state, action: PayloadAction<{ message: Message; outgoing: Outgoing }>) {
      upsert(state, action.payload.message);
      state.outbox[action.payload.message.messageId] = { ...action.payload.outgoing, failed: false };
    },
    messageFailed(state, action: PayloadAction<string>) {
      const entry = state.outbox[action.payload];
      if (entry) entry.failed = true;
    },
    messageRetrying(state, action: PayloadAction<string>) {
      const entry = state.outbox[action.payload];
      if (entry) entry.failed = false;
    },
    /** A new message, or any server-side change to an existing one. */
    messageReceived(state, action: PayloadAction<Message>) {
      upsert(state, action.payload);
      delete state.outbox[action.payload.messageId];
    },
    messageDeleted(state, action: PayloadAction<{ messageId: string; messagesArrayID: string }>) {
      const list = state.byConversation[action.payload.messagesArrayID];
      // It stays in place as "This message was deleted", for everyone.
      const item = list?.find((entry) => entry.messageId === action.payload.messageId);
      if (item) {
        item.deleteTrue = true;
        item.text = '';
        item.media = null;
        item.reactions = [];
        item.translations = {};
        item.transcription = null;
        item.deletedAt = item.deletedAt ?? new Date().toISOString();
      }
      delete state.outbox[action.payload.messageId];
      delete state.languageOverrides[action.payload.messageId];
    },
    messageStatusChanged(state, action: PayloadAction<MessageStatusPayload>) {
      const list = state.byConversation[action.payload.messagesArrayID];
      if (!list) return;
      const ids = new Set(action.payload.messageIds);
      const rank = { pending: 0, sent: 1, delivered: 2, read: 3 } as const;
      for (const message of list) {
        if (ids.has(message.messageId) && rank[action.payload.status] > rank[message.status]) {
          message.status = action.payload.status;
          if (action.payload.status === 'read') {
            message.readAt = action.payload.at;
            message.deliveredAt = message.deliveredAt ?? action.payload.at;
          } else {
            message.deliveredAt = action.payload.at;
          }
        }
      }
    },
    messageOpened(state, action: PayloadAction<{ messagesArrayID: string; messageId: string; userId: string }>) {
      const message = state.byConversation[action.payload.messagesArrayID]?.find((item) => item.messageId === action.payload.messageId);
      if (message && !message.openedBy.includes(action.payload.userId)) message.openedBy.push(action.payload.userId);
    },
    messageLanguageChosen(state, action: PayloadAction<{ messageId: string; language: string }>) {
      state.languageOverrides[action.payload.messageId] = action.payload.language;
    },
    /** Messages saved on the phone, shown the moment a chat opens; the server copy replaces them. */
    messagesHydrated(state, action: PayloadAction<{ messagesArrayID: string; messages: Message[]; overrides: Record<string, string> }>) {
      const { messagesArrayID, messages, overrides } = action.payload;
      const existing = state.byConversation[messagesArrayID] ?? [];
      // Already loaded live: keep it. Only unsent messages there: add the saved ones around them.
      if (existing.some((message) => !state.outbox[message.messageId])) return;
      const merged = new Map(messages.map((message) => [message.messageId, message]));
      for (const message of existing) merged.set(message.messageId, message);
      state.byConversation[messagesArrayID] = [...merged.values()].sort(byTime);
      for (const [id, language] of Object.entries(overrides)) state.languageOverrides[id] ??= language;
    },
    /** Unsent messages saved on the phone, back in their chats after a restart. */
    outboxRestored(state, action: PayloadAction<{ message: Message; outgoing: Outgoing; failed: boolean }[]>) {
      for (const { message, outgoing, failed } of action.payload) {
        if (state.outbox[message.messageId]) continue;
        const list = state.byConversation[message.messagesArrayID];
        if (list?.some((item) => item.messageId === message.messageId && item.status !== 'pending')) continue; // Already sent.
        upsert(state, { ...message, status: 'pending' });
        state.outbox[message.messageId] = { ...outgoing, failed };
      }
    },
    resetMessages: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMessages.pending, (state, action) => {
        state.loading[action.meta.arg.messagesArrayID] = true;
        state.loadingOlder[action.meta.arg.messagesArrayID] = action.meta.arg.older === true;
        state.errors[action.meta.arg.messagesArrayID] = null;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        const { messagesArrayID, messages, older } = action.payload;
        state.loading[messagesArrayID] = false;
        state.loadingOlder[messagesArrayID] = false;
        state.hasMore[messagesArrayID] = messages.length >= PAGE_SIZE;
        const merged = new Map<string, Message>();
        const existing = state.byConversation[messagesArrayID] ?? [];
        if (older) {
          for (const message of existing) merged.set(message.messageId, message);
          for (const message of messages) merged.set(message.messageId, message);
        } else {
          // A fresh load replaces the server copy but keeps messages still in the outbox.
          for (const message of existing) if (state.outbox[message.messageId]) merged.set(message.messageId, message);
          const existingById = new Map(existing.map((message) => [message.messageId, message]));
          const kept = existing.filter((message) => message.timestamp < (messages[0]?.timestamp ?? Infinity));
          for (const message of kept) merged.set(message.messageId, message);
          for (const message of messages) {
            // Keep translations already on the phone that the server copy lacks.
            const before = existingById.get(message.messageId);
            merged.set(message.messageId, before ? { ...message, translations: { ...before.translations, ...message.translations } } : message);
          }
        }
        state.byConversation[messagesArrayID] = [...merged.values()].sort(byTime);
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        state.loading[action.meta.arg.messagesArrayID] = false;
        state.loadingOlder[action.meta.arg.messagesArrayID] = false;
        state.errors[action.meta.arg.messagesArrayID] = action.payload ?? 'UNKNOWN';
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        upsert(state, action.payload);
        delete state.outbox[action.payload.messageId];
      })
      .addCase(retryMessage.fulfilled, (state, action) => {
        upsert(state, action.payload);
        delete state.outbox[action.payload.messageId];
      });
  },
});

export const { messageReceived, messageDeleted, messageOpened, messageStatusChanged, messageLanguageChosen, messagesHydrated, outboxRestored, resetMessages } = messagesSlice.actions;
export default messagesSlice.reducer;

import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { LocalErrorCode } from '@/i18n';
import { api } from '@/services/api';
import type { Conversation, Message, PresencePayload } from '@/types/shared';

import { codeOf, type ThunkConfig } from '../helpers';

interface ConversationsState {
  items: Conversation[];
  loading: boolean;
  loaded: boolean;
  error: LocalErrorCode | null;
  /** Conversation ids whose peer is typing right now. */
  typing: Record<string, boolean>;
  /** Conversation ids whose peer is recording a voice note right now. */
  recording: Record<string, boolean>;
}

const initialState: ConversationsState = { items: [], loading: false, loaded: false, error: null, typing: {}, recording: {} };

const byRecency = (a: Conversation, b: Conversation) => b.updatedAt.localeCompare(a.updatedAt);

export const fetchConversations = createAsyncThunk<Conversation[], void, ThunkConfig>(
  'conversations/fetch',
  async (_, { rejectWithValue }) => {
    try {
      return await api.getConversations();
    } catch (error) {
      return rejectWithValue(codeOf(error));
    }
  },
);

export const openConversation = createAsyncThunk<
  Conversation,
  { userId: string } | { phoneNumber: string },
  ThunkConfig
>('conversations/open', async (target, { rejectWithValue }) => {
  try {
    return await api.openConversation(target);
  } catch (error) {
    return rejectWithValue(codeOf(error));
  }
});

function upsert(state: ConversationsState, conversation: Conversation): void {
  const index = state.items.findIndex((item) => item.messagesArrayID === conversation.messagesArrayID);
  if (index >= 0) state.items[index] = conversation;
  else state.items.push(conversation);
  state.items.sort(byRecency);
}

const conversationsSlice = createSlice({
  name: 'conversations',
  initialState,
  reducers: {
    conversationUpdated(state, action: PayloadAction<Conversation>) {
      upsert(state, action.payload);
    },
    /** Keeps the list preview in step with message edits, reactions and translations. */
    conversationMessageChanged(state, action: PayloadAction<Message>) {
      const conversation = state.items.find((item) => item.messagesArrayID === action.payload.messagesArrayID);
      if (conversation?.lastMessage?.messageId === action.payload.messageId) {
        conversation.lastMessage = action.payload;
      }
    },
    conversationRead(state, action: PayloadAction<string>) {
      const conversation = state.items.find((item) => item.messagesArrayID === action.payload);
      if (conversation) conversation.unreadCount = 0;
    },
    typingChanged(state, action: PayloadAction<{ groupId: string; isTyping: boolean; activity?: 'typing' | 'recording' }>) {
      const map = action.payload.activity === 'recording' ? state.recording : state.typing;
      if (action.payload.isTyping) map[action.payload.groupId] = true;
      else delete map[action.payload.groupId];
    },
    peerPresence(state, action: PayloadAction<PresencePayload>) {
      for (const conversation of state.items) {
        if (conversation.peer._id === action.payload.userId) {
          conversation.peer.online = action.payload.online;
          conversation.peer.lastSeen = action.payload.lastSeen;
        }
      }
    },
    conversationRemoved(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.messagesArrayID !== action.payload);
    },
    /** The list saved on the phone, shown at launch until the server copy arrives. */
    conversationsHydrated(state, action: PayloadAction<Conversation[]>) {
      if (state.items.length === 0) state.items = [...action.payload].sort(byRecency);
    },
    resetConversations: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchConversations.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.items = [...action.payload].sort(byRecency);
      })
      .addCase(fetchConversations.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? 'UNKNOWN';
      })
      .addCase(openConversation.fulfilled, (state, action) => {
        upsert(state, action.payload);
      });
  },
});

export const {
  conversationsHydrated,
  conversationUpdated,
  conversationRemoved,
  conversationMessageChanged,
  conversationRead,
  typingChanged,
  peerPresence,
  resetConversations,
} = conversationsSlice.actions;
export default conversationsSlice.reducer;

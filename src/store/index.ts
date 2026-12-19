import { configureStore } from '@reduxjs/toolkit';

import callsReducer from './slices/callsSlice';
import contactsReducer from './slices/contactsSlice';
import conversationsReducer from './slices/conversationsSlice';
import messagesReducer from './slices/messagesSlice';
import otpReducer from './slices/otpSlice';
import preferencesReducer, { persistPreferences } from './slices/preferencesSlice';
import userReducer from './slices/userSlice';
import { callsHydrated, callsSeenAt } from './slices/callsSlice';
import { contactsHydrated } from './slices/contactsSlice';
import { conversationsHydrated } from './slices/conversationsSlice';
import { loadCallsSeen, loadSnapshot, saveSnapshot } from '@/services/snapshot';

export const store = configureStore({
  reducer: {
    otp: otpReducer,
    user: userReducer,
    contacts: contactsReducer,
    conversations: conversationsReducer,
    messages: messagesReducer,
    calls: callsReducer,
    preferences: preferencesReducer,
  },
  // The development-only deep checks walk the whole state on every action. With chats, cached
  // messages and game updates that took over 100 ms at a time, stalling games and scrolling.
  middleware: (getDefault) => getDefault({ serializableCheck: false, immutableCheck: false }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

let lastPreferences = store.getState().preferences;
store.subscribe(() => {
  const next = store.getState().preferences;
  if (next !== lastPreferences && next.hydrated) persistPreferences(next);
  lastPreferences = next;
});

// Chats list, contacts and calls: shown from the phone at launch, saved again as they change.
let snapshotUser = '';
let snapshotReady = false;
let snapshotTimer: ReturnType<typeof setTimeout> | null = null;
let lastLists: unknown[] = [];
store.subscribe(() => {
  const state = store.getState();
  const userId = state.user.status === 'authenticated' ? (state.user.user?._id ?? '') : '';
  if (userId !== snapshotUser) {
    snapshotUser = userId;
    snapshotReady = false;
    if (snapshotTimer) clearTimeout(snapshotTimer);
    if (!userId) return;
    void loadCallsSeen(userId).then((seen) => {
      if (snapshotUser === userId) store.dispatch(callsSeenAt(seen));
    });
    void loadSnapshot(userId).then((saved) => {
      if (snapshotUser !== userId) return; // Signed out or switched account meanwhile.
      if (saved) {
        store.dispatch(conversationsHydrated(saved.conversations));
        store.dispatch(contactsHydrated(saved.contacts));
        store.dispatch(callsHydrated(saved.calls));
      }
      snapshotReady = true;
    });
    return;
  }
  if (!userId || !snapshotReady) return;
  const lists = [state.conversations.items, state.contacts.items, state.calls.items];
  if (lists.every((list, index) => list === lastLists[index])) return;
  lastLists = lists;
  if (snapshotTimer) clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(() => {
    const now = store.getState();
    void saveSnapshot(userId, { conversations: now.conversations.items, contacts: now.contacts.items, calls: now.calls.items });
  }, 1500);
});

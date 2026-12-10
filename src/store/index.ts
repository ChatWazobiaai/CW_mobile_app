import { configureStore } from '@reduxjs/toolkit';

import callsReducer from './slices/callsSlice';
import contactsReducer from './slices/contactsSlice';
import conversationsReducer from './slices/conversationsSlice';
import messagesReducer from './slices/messagesSlice';
import otpReducer from './slices/otpSlice';
import preferencesReducer, { persistPreferences } from './slices/preferencesSlice';
import userReducer from './slices/userSlice';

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
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

let lastPreferences = store.getState().preferences;
store.subscribe(() => {
  const next = store.getState().preferences;
  if (next !== lastPreferences && next.hydrated) persistPreferences(next);
  lastPreferences = next;
});

import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { LocalErrorCode } from '@/i18n';
import { api } from '@/services/api';
import { contactsAccess, readDeviceContacts, type ContactsAccess } from '@/services/contacts';
import type { ContactEntry, PresencePayload } from '@/types/shared';

import { codeOf, type ThunkConfig } from '../helpers';

interface ContactsState {
  items: ContactEntry[];
  access: ContactsAccess | 'unknown';
  loading: boolean;
  error: LocalErrorCode | null;
}

const initialState: ContactsState = { items: [], access: 'unknown', loading: false, error: null };

/**
 * Loads the contact list. With address-book access the device contacts are synced to the
 * server first; without it the list saved on the server is returned.
 */
export const loadContacts = createAsyncThunk<
  { contacts: ContactEntry[]; access: ContactsAccess },
  { userId: string; requestAccess: boolean },
  ThunkConfig
>('contacts/load', async ({ userId, requestAccess }, { rejectWithValue }) => {
  try {
    const access = await contactsAccess(requestAccess);
    if (access === 'granted') {
      const device = await readDeviceContacts();
      return { contacts: await api.syncContacts(userId, device), access };
    }
    return { contacts: await api.getContacts(userId), access };
  } catch (error) {
    return rejectWithValue(codeOf(error));
  }
});

/** Saves a contact typed in by the user and returns the refreshed list. */
export const addContact = createAsyncThunk<ContactEntry[], { contactName: string; phoneNumber: string }, ThunkConfig>(
  'contacts/add',
  async ({ contactName, phoneNumber }, { rejectWithValue }) => {
    try {
      return await api.addContact(contactName, phoneNumber);
    } catch (error) {
      return rejectWithValue(codeOf(error));
    }
  },
);

export const removeContact = createAsyncThunk<ContactEntry[], string, ThunkConfig>(
  'contacts/remove',
  async (recordID, { rejectWithValue }) => {
    try {
      return await api.removeContact(recordID);
    } catch (error) {
      return rejectWithValue(codeOf(error));
    }
  },
);

const contactsSlice = createSlice({
  name: 'contacts',
  initialState,
  reducers: {
    /** Forgets the synced list on this phone; it is rebuilt at the next sync. */
    contactsCleared(state) {
      state.items = [];
    },
    contactsUpdated(state, action: PayloadAction<ContactEntry[]>) {
      state.items = action.payload;
    },
    contactPresence(state, action: PayloadAction<PresencePayload>) {
      for (const contact of state.items) {
        if (contact.contactUserId === action.payload.userId) {
          contact.online = action.payload.online;
          contact.lastSeen = action.payload.lastSeen;
        }
      }
    },
    /** Contacts saved on the phone, shown at launch until the server copy arrives. */
    contactsHydrated(state, action: PayloadAction<ContactEntry[]>) {
      if (state.items.length === 0) state.items = action.payload;
    },
    resetContacts: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadContacts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadContacts.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.contacts;
        state.access = action.payload.access;
      })
      .addCase(addContact.fulfilled, (state, action) => {
        state.items = action.payload;
      })
      .addCase(removeContact.fulfilled, (state, action) => {
        state.items = action.payload;
      })
      .addCase(loadContacts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? 'UNKNOWN';
      });
  },
});

export const { contactsHydrated, contactsCleared, contactsUpdated, contactPresence, resetContacts } = contactsSlice.actions;
export default contactsSlice.reducer;

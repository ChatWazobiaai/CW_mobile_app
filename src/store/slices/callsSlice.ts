import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { LocalErrorCode } from '@/i18n';
import { api } from '@/services/api';
import type { CallRecord } from '@/types/shared';

import { codeOf, type ThunkConfig } from '../helpers';

interface CallsState {
  items: CallRecord[];
  loading: boolean;
  error: LocalErrorCode | null;
  /** When the calls screen was last opened; missed calls after it count as unseen. */
  seenAt: string | null;
}

const initialState: CallsState = { items: [], loading: false, error: null, seenAt: null };

export const fetchCalls = createAsyncThunk<CallRecord[], void, ThunkConfig>(
  'calls/fetch',
  async (_, { rejectWithValue }) => {
    try {
      return await api.getCalls('all');
    } catch (error) {
      return rejectWithValue(codeOf(error));
    }
  },
);

const callsSlice = createSlice({
  name: 'calls',
  initialState,
  reducers: {
    /** Call history saved on the phone, shown at launch until the server copy arrives. */
    callsHydrated(state, action: PayloadAction<CallRecord[]>) {
      if (state.items.length === 0) state.items = action.payload;
    },
    callsSeenAt(state, action: PayloadAction<string | null>) {
      state.seenAt = action.payload;
    },
    /** Calls deleted from my log. */
    callsRemoved(state, action: PayloadAction<string[]>) {
      const gone = action.payload;
      state.items = state.items.filter((call) => !gone.includes(call.callId));
    },
    resetCalls: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCalls.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCalls.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchCalls.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? 'UNKNOWN';
      });
  },
});

export const { callsHydrated, callsSeenAt, callsRemoved, resetCalls } = callsSlice.actions;

/** An incoming call nobody picked up (missed, or declined on another device). */
export const isMissedCall = (call: CallRecord) => call.direction === 'incoming' && (call.status === 'missed' || call.status === 'rejected');
export default callsSlice.reducer;

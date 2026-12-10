import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { LocalErrorCode } from '@/i18n';
import { api } from '@/services/api';
import type { CallRecord } from '@/types/shared';

import { codeOf, type ThunkConfig } from '../helpers';

interface CallsState {
  items: CallRecord[];
  loading: boolean;
  error: LocalErrorCode | null;
}

const initialState: CallsState = { items: [], loading: false, error: null };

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
  reducers: { resetCalls: () => initialState },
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

export const { resetCalls } = callsSlice.actions;
export default callsSlice.reducer;

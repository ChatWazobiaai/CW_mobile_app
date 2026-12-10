import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { LocalErrorCode } from '@/i18n';
import { api, type OtpTicket } from '@/services/api';
import { saveSession } from '@/services/tokenStorage';
import type { AuthSession } from '@/types/shared';

import { codeOf, type ThunkConfig } from '../helpers';

interface OtpState {
  phoneNumber: string | null;
  resendInSeconds: number;
  /** Only returned by servers running with OTP_DEV_EXPOSE=true. */
  devOtp: string | null;
  sending: boolean;
  verifying: boolean;
  error: LocalErrorCode | null;
}

const initialState: OtpState = {
  phoneNumber: null,
  resendInSeconds: 30,
  devOtp: null,
  sending: false,
  verifying: false,
  error: null,
};

export const sendOtp = createAsyncThunk<OtpTicket, string, ThunkConfig>(
  'otp/send',
  async (phoneNumber, { rejectWithValue }) => {
    try {
      return await api.sendOtp(phoneNumber);
    } catch (error) {
      return rejectWithValue(codeOf(error));
    }
  },
);

export const resendOtp = createAsyncThunk<OtpTicket, string, ThunkConfig>(
  'otp/resend',
  async (phoneNumber, { rejectWithValue }) => {
    try {
      return await api.resendOtp(phoneNumber);
    } catch (error) {
      return rejectWithValue(codeOf(error));
    }
  },
);

export const verifyOtp = createAsyncThunk<AuthSession, { phoneNumber: string; otp: string }, ThunkConfig>(
  'otp/verify',
  async ({ phoneNumber, otp }, { rejectWithValue }) => {
    try {
      const session = await api.verifyOtp(phoneNumber, otp);
      await saveSession(session);
      return session;
    } catch (error) {
      return rejectWithValue(codeOf(error));
    }
  },
);

const otpSlice = createSlice({
  name: 'otp',
  initialState,
  reducers: {
    clearOtpError(state) {
      state.error = null;
    },
    resetOtp: () => initialState,
  },
  extraReducers: (builder) => {
    for (const thunk of [sendOtp, resendOtp]) {
      builder
        .addCase(thunk.pending, (state) => {
          state.sending = true;
          state.error = null;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.sending = false;
          state.phoneNumber = action.payload.phoneNumber;
          state.resendInSeconds = action.payload.resendInSeconds;
          state.devOtp = action.payload.devOtp ?? null;
        })
        .addCase(thunk.rejected, (state, action) => {
          state.sending = false;
          state.error = action.payload ?? 'UNKNOWN';
        });
    }
    builder
      .addCase(verifyOtp.pending, (state) => {
        state.verifying = true;
        state.error = null;
      })
      .addCase(verifyOtp.fulfilled, (state) => {
        state.verifying = false;
        state.devOtp = null;
      })
      .addCase(verifyOtp.rejected, (state, action) => {
        state.verifying = false;
        state.error = action.payload ?? 'UNKNOWN';
      });
  },
});

export const { clearOtpError, resetOtp } = otpSlice.actions;
export default otpSlice.reducer;

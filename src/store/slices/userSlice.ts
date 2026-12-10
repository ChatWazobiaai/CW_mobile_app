import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { isAppLanguage, restoreLanguage, setAppLanguage } from '@/i18n';
import type { LocalErrorCode } from '@/i18n';
import { api, type ProfileUpdate } from '@/services/api';
import { disconnectSocket } from '@/services/socket';
import { clearSession, getRefreshToken, loadTokens, loadUser, saveUser } from '@/services/tokenStorage';
import type { User } from '@/types/shared';

import { codeOf, type ThunkConfig } from '../helpers';
import { verifyOtp } from './otpSlice';
import { clearMessageCache } from '@/services/messageCache';
import { clearSnapshots } from '@/services/snapshot';
import { unregisterForPush } from '@/services/notifications';

interface UserState {
  status: 'loading' | 'guest' | 'authenticated';
  user: User | null;
  updating: boolean;
  error: LocalErrorCode | null;
}

const initialState: UserState = { status: 'loading', user: null, updating: false, error: null };

/** Restores the saved session at launch, then refreshes the profile in the background. */
export const bootstrapSession = createAsyncThunk<User | null>('user/bootstrap', async (_, { dispatch }) => {
  await restoreLanguage();
  const [tokens, cached] = await Promise.all([loadTokens(), loadUser()]);
  if (!tokens || !cached) return null;
  void api
    .me()
    .then(async (fresh) => {
      await saveUser(fresh);
      dispatch(userSlice.actions.setUser(fresh));
    })
    .catch((error: unknown) => {
      // The account no longer exists on the server: sign out instead of showing stale data.
      if (codeOf(error) === 'USER_NOT_FOUND') void dispatch(dropSession());
    });
  return cached;
});

export const updateProfile = createAsyncThunk<User, ProfileUpdate, ThunkConfig>(
  'user/update',
  async (changes, { rejectWithValue }) => {
    try {
      const user = await api.updateProfile(changes);
      await saveUser(user);
      if (changes.language && isAppLanguage(changes.language)) await setAppLanguage(changes.language);
      return user;
    } catch (error) {
      return rejectWithValue(codeOf(error));
    }
  },
);

/** Saved chats and lists belong to this account; the next one on this phone must never see them. */
async function clearLocalData(): Promise<void> {
  await Promise.all([clearMessageCache(), clearSnapshots()]);
}

export const logoutUser = createAsyncThunk('user/logout', async () => {
  const refreshToken = getRefreshToken();
  // Stop pushes to this phone while the session can still prove who it is.
  await unregisterForPush();
  disconnectSocket();
  if (refreshToken) await api.logout(refreshToken).catch(() => undefined);
  await clearSession();
  await clearLocalData();
});

/** Deletes the account and everything in it on the server, then signs out here. */
export const deleteAccount = createAsyncThunk<void, void, ThunkConfig>('user/delete', async (_, { rejectWithValue }) => {
  try {
    await api.deleteAccount();
  } catch (error) {
    return rejectWithValue(codeOf(error));
  }
  disconnectSocket();
  await clearSession();
  await clearLocalData();
});

/** Drops the local session without calling the server (refresh token rejected). */
export const dropSession = createAsyncThunk('user/drop', async () => {
  disconnectSocket();
  await clearSession();
  await clearLocalData();
});

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    clearUserError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = action.payload ? 'authenticated' : 'guest';
      })
      .addCase(bootstrapSession.rejected, (state) => {
        state.status = 'guest';
      })
      .addCase(verifyOtp.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.status = 'authenticated';
      })
      .addCase(updateProfile.pending, (state) => {
        state.updating = true;
        state.error = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.updating = false;
        state.user = action.payload;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.updating = false;
        state.error = action.payload ?? 'UNKNOWN';
      });
    for (const thunk of [logoutUser, dropSession, deleteAccount]) {
      builder.addCase(thunk.fulfilled, (state) => {
        state.user = null;
        state.status = 'guest';
      });
    }
  },
});

export const { setUser, clearUserError } = userSlice.actions;
export default userSlice.reducer;

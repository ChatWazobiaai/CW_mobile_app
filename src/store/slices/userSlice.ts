import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { isAppLanguage, restoreLanguage, setAppLanguage } from '@/i18n';
import type { LocalErrorCode } from '@/i18n';
import { api, type ProfileUpdate } from '@/services/api';
import { disconnectSocket } from '@/services/socket';
import {
  activateOtherAccount,
  clearSession,
  getRefreshToken,
  listOtherAccounts,
  loadTokens,
  loadUser,
  saveUser,
  stashActiveAccount,
} from '@/services/tokenStorage';
import type { User } from '@/types/shared';

import { codeOf, type ThunkConfig } from '../helpers';
import { verifyOtp } from './otpSlice';
import { clearMessageCache } from '@/services/messageCache';
import { clearOutboxes } from '@/services/outboxStore';
import { clearSnapshots } from '@/services/snapshot';
import { forgetPushToken, unregisterForPush } from '@/services/notifications';

interface UserState {
  status: 'loading' | 'guest' | 'authenticated';
  user: User | null;
  updating: boolean;
  error: LocalErrorCode | null;
}

const initialState: UserState = { status: 'loading', user: null, updating: false, error: null };

/** Restores the saved session at launch, then refreshes the profile in the background. */
export const bootstrapSession = createAsyncThunk<User | null>('user/bootstrap', async (_, { dispatch }) => {
  // Read together: the language, the sign-in and the saved profile don't depend on each other.
  const [, tokens, cached] = await Promise.all([restoreLanguage(), loadTokens(), loadUser()]);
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
  await Promise.all([clearMessageCache(), clearSnapshots(), clearOutboxes()]);
}

/** Everything tied to the account in use goes before another account takes over this phone. */
async function leaveActiveAccount(dispatch: (action: unknown) => unknown): Promise<void> {
  dispatch(userSlice.actions.accountChanging());
  // The next account to register claims this phone's push token, so only it gets calls and notifications.
  forgetPushToken();
  disconnectSocket();
  await clearMessageCache();
}

/** Opens the next saved account after this one signed out or was deleted. False when none is left. */
async function openNextAccount(dispatch: (action: unknown) => unknown): Promise<boolean> {
  for (const next of await listOtherAccounts()) {
    if (!(await activateOtherAccount(next._id))) continue;
    dispatch(userSlice.actions.accountChanging());
    await dispatch(bootstrapSession());
    return true;
  }
  return false;
}

/** Switches to another account signed in on this phone; the current one stays signed in. */
export const switchAccount = createAsyncThunk('user/switch', async (userId: string, { dispatch, getState }) => {
  const previous = (getState() as { user: UserState }).user.user?._id ?? null;
  if (previous === userId) return;
  await leaveActiveAccount(dispatch);
  await stashActiveAccount();
  // Its sign-in expired while it was put aside: go back to the account we came from.
  if (!(await activateOtherAccount(userId)) && previous) await activateOtherAccount(previous);
  await dispatch(bootstrapSession());
});

/** Puts the current account aside, still signed in, and opens sign-in for another one. */
export const addAccount = createAsyncThunk('user/add', async (_, { dispatch }) => {
  await leaveActiveAccount(dispatch);
  await stashActiveAccount();
});

export const logoutUser = createAsyncThunk('user/logout', async (_, { dispatch }) => {
  const refreshToken = getRefreshToken();
  // Stop pushes to this phone while the session can still prove who it is.
  const pushToken = await unregisterForPush();
  disconnectSocket();
  if (refreshToken) await api.logout(refreshToken, pushToken).catch(() => undefined);
  await clearSession();
  await clearLocalData();
  // Another account is still signed in here: carry on in it instead of the welcome screen.
  return openNextAccount(dispatch);
});

/** Deletes the account and everything in it on the server, then signs out here. */
export const deleteAccount = createAsyncThunk<boolean, void, ThunkConfig>('user/delete', async (_, { dispatch, rejectWithValue }) => {
  try {
    await api.deleteAccount();
  } catch (error) {
    return rejectWithValue(codeOf(error));
  }
  forgetPushToken();
  disconnectSocket();
  await clearSession();
  await clearLocalData();
  return openNextAccount(dispatch);
});

/** Drops the local session without calling the server (refresh token rejected). */
export const dropSession = createAsyncThunk('user/drop', async () => {
  // The next account to sign in claims this phone's token on the server.
  forgetPushToken();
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
    /** Between two accounts: nothing of the old one stays on screen while the next one loads. */
    accountChanging(state) {
      state.user = null;
      state.status = 'loading';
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
    // Signed out with no other account to open (an account that opened already set its own state).
    builder.addCase(logoutUser.fulfilled, (state, action) => {
      if (action.payload) return;
      state.user = null;
      state.status = 'guest';
    });
    builder.addCase(deleteAccount.fulfilled, (state, action) => {
      if (action.payload) return;
      state.user = null;
      state.status = 'guest';
    });
    for (const thunk of [dropSession, addAccount]) {
      builder.addCase(thunk.fulfilled, (state) => {
        state.user = null;
        state.status = 'guest';
      });
    }
  },
});

export const { setUser, clearUserError } = userSlice.actions;
export default userSlice.reducer;

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { api } from '@/services/api';
import type { LanguageOption } from '@/types/shared';

const STORAGE_KEY = 'cw.preferences';

export const FLOATING_SIZE_MIN = 0;
export const FLOATING_SIZE_MAX = 5;

interface Persisted {
  /** 0..5, the "Preference Size" slider. */
  floatingButtonSize: number;
  showFloatingButton: boolean;
  /** Whether translations are shown under incoming messages. */
  translationOn: boolean;
  studioWelcomeSeen: boolean;
}

interface PreferencesState extends Persisted {
  hydrated: boolean;
  languages: LanguageOption[];
}

const defaults: Persisted = {
  // The largest size by default.
  floatingButtonSize: FLOATING_SIZE_MAX,
  showFloatingButton: true,
  translationOn: true,
  studioWelcomeSeen: false,
};

const initialState: PreferencesState = { ...defaults, hydrated: false, languages: [] };

export const hydratePreferences = createAsyncThunk<Partial<Persisted>>('preferences/hydrate', async () => {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Partial<Persisted>;
  } catch {
    return {};
  }
});

export const fetchLanguages = createAsyncThunk<LanguageOption[]>('preferences/languages', () => api.languages());

export function persistPreferences(state: PreferencesState): void {
  const { floatingButtonSize, showFloatingButton, translationOn, studioWelcomeSeen } = state;
  const snapshot: Persisted = { floatingButtonSize, showFloatingButton, translationOn, studioWelcomeSeen };
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState,
  reducers: {
    setFloatingButtonSize(state, action: PayloadAction<number>) {
      state.floatingButtonSize = Math.min(FLOATING_SIZE_MAX, Math.max(FLOATING_SIZE_MIN, action.payload));
    },
    setShowFloatingButton(state, action: PayloadAction<boolean>) {
      state.showFloatingButton = action.payload;
    },
    setTranslationOn(state, action: PayloadAction<boolean>) {
      state.translationOn = action.payload;
    },
    setStudioWelcomeSeen(state) {
      state.studioWelcomeSeen = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydratePreferences.fulfilled, (state, action) => {
        Object.assign(state, defaults, action.payload);
        state.hydrated = true;
      })
      .addCase(hydratePreferences.rejected, (state) => {
        state.hydrated = true;
      })
      .addCase(fetchLanguages.fulfilled, (state, action) => {
        state.languages = action.payload;
      });
  },
});

export const { setFloatingButtonSize, setShowFloatingButton, setTranslationOn, setStudioWelcomeSeen } =
  preferencesSlice.actions;
export default preferencesSlice.reducer;

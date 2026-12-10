import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import type { AuthSession, User } from '@/types/shared';

const ACCESS_KEY = 'cw.accessToken';
const REFRESH_KEY = 'cw.refreshToken';
const USER_KEY = 'cw.user';

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

let memory: Tokens | null = null;

export async function loadTokens(): Promise<Tokens | null> {
  if (memory) return memory;
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_KEY),
    SecureStore.getItemAsync(REFRESH_KEY),
  ]);
  memory = accessToken && refreshToken ? { accessToken, refreshToken } : null;
  return memory;
}

export function getAccessToken(): string | null {
  return memory?.accessToken ?? null;
}

export function getRefreshToken(): string | null {
  return memory?.refreshToken ?? null;
}

export async function saveTokens(tokens: Tokens): Promise<void> {
  memory = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, tokens.accessToken),
    SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken),
  ]);
}

export async function saveSession(session: AuthSession): Promise<void> {
  await Promise.all([saveTokens(session), saveUser(session.user)]);
}

export async function saveUser(user: User): Promise<void> {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function loadUser(): Promise<User | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  memory = null;
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
    AsyncStorage.removeItem(USER_KEY),
  ]);
}

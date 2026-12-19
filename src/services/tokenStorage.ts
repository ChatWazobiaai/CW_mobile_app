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
  // Signing in again to an account that was put aside: it's the one in use now, not a saved one.
  const others = await listOtherAccounts();
  if (others.some((user) => user._id === session.user._id)) await removeOtherAccount(session.user._id);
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

// ---- Other signed-in accounts ----
// Accounts you can switch to without signing in again. Only accounts not in use live here: the one
// in use is the session above. Tokens stay in secure storage; the list of names and photos does not.

const ACCOUNTS_KEY = 'cw.accounts';
/** The most accounts one phone keeps signed in. */
export const MAX_ACCOUNTS = 5;
const vaultKey = (userId: string, kind: 'a' | 'r') => `cw.acct.${userId}.${kind}`;

export async function listOtherAccounts(): Promise<User[]> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
    const list = raw ? (JSON.parse(raw) as User[]) : [];
    return Array.isArray(list) ? list.filter((user) => typeof user?._id === 'string') : [];
  } catch {
    return [];
  }
}

async function writeOtherAccounts(list: User[]): Promise<void> {
  await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
}

/** Forgets a saved account on this phone (its tokens and its place in the list). */
export async function removeOtherAccount(userId: string): Promise<void> {
  await Promise.all([SecureStore.deleteItemAsync(vaultKey(userId, 'a')), SecureStore.deleteItemAsync(vaultKey(userId, 'r'))]);
  await writeOtherAccounts((await listOtherAccounts()).filter((user) => user._id !== userId));
}

/** Puts the account in use aside, still signed in, so another can take over. */
export async function stashActiveAccount(): Promise<void> {
  const [tokens, user] = await Promise.all([loadTokens(), loadUser()]);
  if (!tokens || !user) return;
  await Promise.all([
    SecureStore.setItemAsync(vaultKey(user._id, 'a'), tokens.accessToken),
    SecureStore.setItemAsync(vaultKey(user._id, 'r'), tokens.refreshToken),
  ]);
  const others = (await listOtherAccounts()).filter((item) => item._id !== user._id);
  await writeOtherAccounts([user, ...others]);
  await clearSession();
}

/** Makes a saved account the one in use. False when its tokens are gone, so it can't be opened. */
export async function activateOtherAccount(userId: string): Promise<boolean> {
  const user = (await listOtherAccounts()).find((item) => item._id === userId);
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(vaultKey(userId, 'a')),
    SecureStore.getItemAsync(vaultKey(userId, 'r')),
  ]);
  await removeOtherAccount(userId);
  if (!user || !accessToken || !refreshToken) return false;
  await saveSession({ accessToken, refreshToken, user });
  return true;
}

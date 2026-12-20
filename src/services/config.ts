import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

const SERVER_PORT = 1008;

/** Inside the Android emulator, "localhost" is the emulator itself; 10.0.2.2 is the computer running it. */
function reachableFromDevice(url: string): string {
  if (Platform.OS !== 'android') return url;
  return url.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/, '$110.0.2.2');
}

function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return reachableFromDevice(configured.replace(/\/+$/, ''));
  // In development the server runs on the same computer as the Expo dev server.
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return reachableFromDevice(`http://${host || 'localhost'}:${SERVER_PORT}`);
}

export const API_URL = resolveApiUrl();

/** Expo Go ships a fixed set of native modules; native WebRTC is not one of them. */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** This build's version (1.2.0 and so on); the server hides features an older build can't show. */
export const APP_VERSION: string = Constants.nativeAppVersion ?? Constants.expoConfig?.version ?? '0.0.0';

/** The public website, home of the privacy policy and terms. */
export const WEBSITE_URL = (process.env.EXPO_PUBLIC_WEBSITE_URL?.trim() || 'https://www.chatwazobiaai.com').replace(/\/+$/, '');

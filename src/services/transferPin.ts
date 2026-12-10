import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/** The PIN, kept in the phone's secure storage behind Face ID / fingerprint, when the user turns that on. */
const PIN_KEY = 'cw.transferPin.biometric';
/** Whether that is on; kept apart so checking never triggers a Face ID prompt. */
const ON_KEY = 'cw.transferPin.biometricOn';

export function biometricsAvailable(): boolean {
  try {
    return SecureStore.canUseBiometricAuthentication();
  } catch {
    return false;
  }
}

export async function biometricsOn(): Promise<boolean> {
  return (await AsyncStorage.getItem(ON_KEY)) === '1' && biometricsAvailable();
}

/** Stores the PIN so Face ID / fingerprint can unlock it instead of typing. */
export async function enableBiometrics(pin: string, prompt: string): Promise<void> {
  await SecureStore.setItemAsync(PIN_KEY, pin, { requireAuthentication: true, authenticationPrompt: prompt, keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY });
  await AsyncStorage.setItem(ON_KEY, '1');
}

export async function disableBiometrics(): Promise<void> {
  await AsyncStorage.removeItem(ON_KEY);
  await SecureStore.deleteItemAsync(PIN_KEY).catch(() => undefined);
}

/** Asks for Face ID / fingerprint and returns the PIN, or null when cancelled or unavailable. */
export async function unlockWithBiometrics(prompt: string): Promise<string | null> {
  if (!(await biometricsOn())) return null;
  try {
    return await SecureStore.getItemAsync(PIN_KEY, { requireAuthentication: true, authenticationPrompt: prompt });
  } catch {
    // Cancelled, locked out, or the fingerprints changed (the stored key is then invalid).
    return null;
  }
}

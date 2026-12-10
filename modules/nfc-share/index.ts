import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

interface NfcShareNative {
  status(): { hasNfc: boolean; enabled: boolean; canEmulate: boolean };
  startSharing(url: string): boolean;
  stopSharing(): void;
  openNfcSettings(): void;
}

/** Android builds that include it; null on iPhone and older builds. */
export const NfcShare: NfcShareNative | null = Platform.OS === 'android' ? requireOptionalNativeModule<NfcShareNative>('NfcShare') : null;

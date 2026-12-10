import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

interface IncomingCallNative {
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): void;
  show(options: { callId: string; title: string; body: string; answerLabel: string; declineLabel: string; channelName: string }): boolean;
  cancel(callId: string): void;
  setShowOverLockScreen(on: boolean): void;
}

/** Android only, and only in builds that include it; null elsewhere. */
export const IncomingCall: IncomingCallNative | null =
  Platform.OS === 'android' ? requireOptionalNativeModule<IncomingCallNative>('IncomingCall') : null;

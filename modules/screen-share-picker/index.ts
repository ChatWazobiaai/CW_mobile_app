import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

interface ScreenSharePickerNative {
  /** Opens iOS's broadcast sheet; true once the person started the broadcast, false if they closed it. */
  start(): Promise<boolean>;
}

/** iPhone builds that include it; null on Android and older builds. */
export const ScreenSharePicker: ScreenSharePickerNative | null =
  Platform.OS === 'ios' ? requireOptionalNativeModule<ScreenSharePickerNative>('ScreenSharePicker') : null;

import { requireOptionalNativeModule } from 'expo';

type ScreenCaptureModule = typeof import('expo-screen-capture');

/**
 * expo-screen-capture, or null in a build made before it was added (its native half would be
 * missing, and loading it would crash the app).
 */
const screenCapture: ScreenCaptureModule | null = requireOptionalNativeModule('ExpoScreenCapture')
  ? (require('expo-screen-capture') as ScreenCaptureModule)
  : null;

/** Blocks screenshots and screen recording for the whole app, and blurs it in the app switcher. */
export async function protectScreen(): Promise<void> {
  if (!screenCapture) return;
  await screenCapture.preventScreenCaptureAsync('app').catch(() => undefined);
  await screenCapture.enableAppSwitcherProtectionAsync?.(0.6).catch(() => undefined);
}

/** Calls `listener` when a screenshot is attempted; returns the unsubscribe. A no-op without the module. */
export function onScreenshot(listener: () => void): () => void {
  if (!screenCapture) return () => undefined;
  const subscription = screenCapture.addScreenshotListener(listener);
  return () => subscription.remove();
}

import i18n from 'i18next';
import { AppState } from 'react-native';

import { IncomingCall } from '../../modules/incoming-call';
import type { CallSession } from '@/types/shared';

/** True on Android builds that have the full-screen call module. */
export const nativeIncomingCallAvailable = () => IncomingCall !== null;

/** Android 14+ lets people switch full-screen calls off; true elsewhere or when allowed. */
export function canUseFullScreenCalls(): boolean {
  try {
    return IncomingCall?.canUseFullScreenIntent() ?? true;
  } catch {
    return true;
  }
}

export function openFullScreenCallSettings(): void {
  try {
    IncomingCall?.openFullScreenIntentSettings();
  } catch {
    // Settings screen not available on this phone.
  }
}

/**
 * Rings with the phone's ringtone in a full-screen notification. Only while the app is in the
 * background: in front, the in-app call screen already rings.
 */
export function ringNatively(session: CallSession): boolean {
  if (!IncomingCall || AppState.currentState === 'active') return false;
  try {
    return IncomingCall.show({
      callId: session.callId,
      title: session.peer.name,
      body: i18n.t(session.type === 'video' ? 'calls.incomingVideo' : 'calls.incomingVoice'),
      answerLabel: i18n.t('calls.answer'),
      declineLabel: i18n.t('calls.decline'),
      channelName: i18n.t('calls.channelName'),
    });
  } catch {
    return false;
  }
}

export function stopNativeRinging(callId: string): void {
  try {
    IncomingCall?.cancel(callId);
  } catch {
    // Already gone.
  }
}

export function showOverLockScreen(on: boolean): void {
  try {
    IncomingCall?.setShowOverLockScreen(on);
  } catch {
    // No activity right now.
  }
}

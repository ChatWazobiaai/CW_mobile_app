import { isExpoGo } from './config';

type WebRTCModule = typeof import('react-native-webrtc');
type InCallManagerModule = typeof import('react-native-incall-manager').default;

let webrtc: WebRTCModule | null | undefined;
let inCall: InCallManagerModule | null | undefined;

/**
 * react-native-webrtc is native code that Expo Go does not contain, so it is only
 * loaded in development and production builds. Returns null inside Expo Go.
 */
export function getWebRTC(): WebRTCModule | null {
  if (webrtc !== undefined) return webrtc;
  if (isExpoGo) {
    webrtc = null;
    return webrtc;
  }
  try {
    webrtc = require('react-native-webrtc') as WebRTCModule;
  } catch {
    webrtc = null;
  }
  return webrtc;
}

function inCallManager(): InCallManagerModule | null {
  if (inCall !== undefined) return inCall;
  if (isExpoGo) {
    inCall = null;
    return inCall;
  }
  try {
    inCall = (require('react-native-incall-manager') as { default: InCallManagerModule }).default;
  } catch {
    inCall = null;
  }
  return inCall;
}

/** Runs an audio-routing call; a missing or failing native module never breaks a call. */
function safely(run: (manager: InCallManagerModule) => void): void {
  const manager = inCallManager();
  if (!manager) return;
  try {
    run(manager);
  } catch {
    // Audio routing is an enhancement; the WebRTC session itself is unaffected.
  }
}

/** Earpiece / speaker routing, ringtone and screen wake for calls. */
export const callAudio = {
  start: (media: 'audio' | 'video') =>
    safely((manager) => {
      manager.start({ media });
      manager.setForceSpeakerphoneOn(media === 'video');
      manager.setKeepScreenOn(true);
    }),
  stop: () =>
    safely((manager) => {
      manager.setKeepScreenOn(false);
      manager.stop();
    }),
  setSpeaker: (on: boolean) => safely((manager) => manager.setForceSpeakerphoneOn(on)),
  startRingtone: () => safely((manager) => manager.startRingtone('_DEFAULT_', [0, 600, 400], 'default', 45)),
  stopRingtone: () => safely((manager) => manager.stopRingtone()),
};

export function callsSupported(): boolean {
  return getWebRTC() !== null;
}

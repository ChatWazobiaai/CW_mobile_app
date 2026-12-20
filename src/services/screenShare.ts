import * as Device from 'expo-device';
import { Platform } from 'react-native';
import type { MediaStream, MediaStreamTrack, RTCPeerConnection } from 'react-native-webrtc';

import { ScreenSharePicker } from '../../modules/screen-share-picker';
import { getWebRTC } from './webrtc';

/**
 * Android: the WebRTC library brings its own capture service. iPhone: the app's broadcast add-on
 * (plugins/screen-share-extension) records the screen and hands the frames to the app.
 */
export const screenShareSupported = Platform.OS === 'android' || (Platform.OS === 'ios' && ScreenSharePicker !== null);

/**
 * The iPhone simulator has no screen-broadcast service: iOS never shows its Start Broadcast sheet
 * there, and the call library refuses screen capture. Only a real iPhone can share its screen.
 */
export const screenShareBlockedOnSimulator = Platform.OS === 'ios' && !Device.isDevice;

/** Asks the phone to capture the screen (the system shows its own consent prompt). */
export async function captureScreen(): Promise<MediaStream> {
  const webrtc = getWebRTC();
  if (!webrtc || !screenShareSupported) throw new Error('Screen sharing is not available on this phone');
  if (Platform.OS === 'ios') {
    // iOS's own "Start Broadcast" sheet; the add-on only sends frames once the person starts it.
    const started = await ScreenSharePicker?.start();
    if (!started) throw new Error('Screen sharing was not started');
    return webrtc.mediaDevices.getDisplayMedia({});
  }
  // Half resolution keeps text readable while staying light enough to send to several people.
  return webrtc.mediaDevices.getDisplayMedia({ android: { resolutionScale: 0.5 } });
}

/**
 * Puts `track` on the connection's outgoing picture. Returns true when a picture was already being
 * sent (it is simply swapped), false when the track had to be added, which needs a new offer.
 */
export async function sendPicture(pc: RTCPeerConnection, stream: MediaStream, track: MediaStreamTrack | null): Promise<boolean> {
  const sender = pc.getSenders().find((each) => each.track?.kind === 'video' || (track === null && each.track === null));
  if (sender) {
    await sender.replaceTrack(track);
    return true;
  }
  if (track) pc.addTrack(track, stream);
  return false;
}

/** A fresh offer for a connection whose tracks changed, so the other side starts receiving them. */
export async function reoffer(pc: RTCPeerConnection): Promise<string> {
  const offer = (await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true })) as { sdp: string; type: string };
  await pc.setLocalDescription(offer);
  return offer.sdp;
}

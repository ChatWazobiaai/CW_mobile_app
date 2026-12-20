import type { MediaStream, MediaStreamTrack, RTCPeerConnection } from 'react-native-webrtc';

import type { CallSignal, CallType, IceServer } from '@/types/shared';

import { captureScreen, reoffer, sendPicture } from './screenShare';
import { callAudio, getWebRTC } from './webrtc';

export type ConnectionQuality = 'good' | 'fair' | 'poor';
export type EngineState = 'connecting' | 'connected' | 'reconnecting' | 'failed';

export interface CallEngineEvents {
  onSignal: (signal: CallSignal) => void;
  onLocalStream: (url: string | null) => void;
  onRemoteStream: (url: string | null, hasVideo: boolean) => void;
  onState: (state: EngineState) => void;
  onQuality: (quality: ConnectionQuality) => void;
}

interface StatsEntry {
  type?: string;
  state?: string;
  nominated?: boolean;
  currentRoundTripTime?: number;
  kind?: string;
  packetsLost?: number;
  packetsReceived?: number;
}

/**
 * One peer-to-peer call: owns the camera/microphone stream and the RTCPeerConnection.
 * Signalling (offer / answer / ICE candidates) is handed to the caller, which relays
 * it over Socket.io.
 */
export class CallEngine {
  private pc: RTCPeerConnection | null = null;
  private local: MediaStream | null = null;
  private pendingCandidates: Extract<CallSignal, { kind: 'candidate' }>[] = [];
  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private lastLost = 0;
  private lastReceived = 0;
  private closed = false;
  private frontCamera = true;
  /** The side that made the offer also leads any reconnection, so both sides never offer at once. */
  private offerer = false;
  private recoveryTimer: ReturnType<typeof setTimeout> | null = null;
  private giveUpTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private type: CallType,
    private readonly events: CallEngineEvents,
  ) {}

  /** Opens the microphone (and camera for video calls) and prepares the connection. */
  async start(iceServers: IceServer[]): Promise<void> {
    const webrtc = getWebRTC();
    if (!webrtc) throw new Error('WebRTC is not available in this build');

    const stream = await webrtc.mediaDevices.getUserMedia({
      audio: true,
      video: this.type === 'video' ? { facingMode: 'user', width: 640, height: 480, frameRate: 24 } : false,
    });
    if (this.closed) {
      stream.getTracks().forEach((track) => track.stop());
      stream.release();
      return;
    }
    this.local = stream;
    this.events.onLocalStream(this.type === 'video' ? stream.toURL() : null);

    const pc = new webrtc.RTCPeerConnection({ iceServers, bundlePolicy: 'max-bundle' });
    this.pc = pc;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.addEventListener('icecandidate', (event) => {
      const candidate = event.candidate;
      if (!candidate || !candidate.candidate) return;
      this.events.onSignal({
        kind: 'candidate',
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid ?? null,
        sdpMLineIndex: candidate.sdpMLineIndex ?? null,
      });
    });

    pc.addEventListener('track', (event) => {
      const remote = event.streams[0];
      if (!remote) return;
      this.events.onRemoteStream(remote.toURL(), remote.getVideoTracks().length > 0);
    });

    pc.addEventListener('connectionstatechange', () => {
      switch (pc.connectionState) {
        case 'connected':
          this.clearRecovery();
          this.events.onState('connected');
          this.startStats();
          break;
        case 'disconnected':
          // Often a network change (Wi-Fi to mobile data). Give it a moment to recover by itself,
          // then find a new route.
          this.events.onState('reconnecting');
          this.scheduleRecovery(2500);
          break;
        case 'failed':
          this.events.onState('reconnecting');
          this.scheduleRecovery(0);
          break;
        default:
          break;
      }
    });

    callAudio.start(this.type);
  }

  /** True once this side is sending a camera picture. */
  hasVideo(): boolean {
    return (this.local?.getVideoTracks().length ?? 0) > 0;
  }

  /**
   * Turns a voice call into a video call from this side: opens the camera, adds it to the live
   * connection and renegotiates, so the other side starts receiving the picture.
   */
  async addVideo(): Promise<void> {
    const webrtc = getWebRTC();
    const pc = this.pc;
    const local = this.local;
    if (!webrtc || !pc || !local || this.closed || this.hasVideo()) return;
    const camera = await webrtc.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: this.frontCamera ? 'user' : 'environment', width: 640, height: 480, frameRate: 24 },
    });
    const track = camera.getVideoTracks()[0];
    if (!track || this.closed) {
      camera.getTracks().forEach((each) => each.stop());
      return;
    }
    local.addTrack(track);
    pc.addTrack(track, local);
    this.type = 'video';
    this.events.onLocalStream(local.toURL());
    // A fresh offer carries the new picture; who leads reconnection stays as it was.
    const offer = (await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true })) as { sdp: string; type: string };
    await pc.setLocalDescription(offer);
    this.events.onSignal({ kind: 'offer', sdp: offer.sdp });
  }

  private screen: MediaStream | null = null;

  /** True while this side is sharing its screen instead of the camera. */
  isSharingScreen(): boolean {
    return this.screen !== null;
  }

  /**
   * Shares the screen: on a video call the camera picture is swapped for it; on a voice call it is
   * added as a picture (the other side then sees it as video). `onEnded` runs if the phone stops it.
   */
  async startScreenShare(onEnded: () => void): Promise<void> {
    const pc = this.pc;
    const local = this.local;
    if (!pc || !local || this.closed || this.screen) return;
    const screen = await captureScreen();
    const track = screen.getVideoTracks()[0];
    if (!track || this.closed) {
      screen.getTracks().forEach((each) => each.stop());
      return;
    }
    this.screen = screen;
    track.addEventListener('ended', () => {
      void this.stopScreenShare().then(onEnded);
    });
    const swapped = await sendPicture(pc, local, track);
    if (!swapped) this.events.onSignal({ kind: 'offer', sdp: await reoffer(pc) });
    this.events.onLocalStream(screen.toURL());
  }

  /** Back to the camera (or to no picture on a voice call). */
  async stopScreenShare(): Promise<void> {
    const screen = this.screen;
    const pc = this.pc;
    if (!screen) return;
    this.screen = null;
    const camera = this.local?.getVideoTracks()[0] ?? null;
    if (pc && this.local) await sendPicture(pc, this.local, camera).catch(() => undefined);
    screen.getTracks().forEach((each) => each.stop());
    screen.release();
    this.events.onLocalStream(camera && this.local ? this.local.toURL() : null);
  }

  /** Caller side: creates and sends the offer once the callee has accepted. */
  async createOffer(iceRestart = false): Promise<void> {
    const pc = this.pc;
    if (!pc) return;
    this.offerer = true;
    const offer = (await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: this.type === 'video',
      iceRestart,
    })) as { sdp: string; type: string };
    await pc.setLocalDescription(offer);
    this.events.onSignal({ kind: 'offer', sdp: offer.sdp });
  }

  /** Signals are applied one at a time, in arrival order: an answer must never race its own candidates. */
  private signalQueue: Promise<void> = Promise.resolve();

  /** Applies a signalling message from the other side. */
  handleSignal(signal: CallSignal): Promise<void> {
    const next = this.signalQueue.then(() => this.applySignal(signal));
    // One bad message must not block the ones behind it.
    this.signalQueue = next.catch(() => undefined);
    return next;
  }

  private async applySignal(signal: CallSignal): Promise<void> {
    const webrtc = getWebRTC();
    const pc = this.pc;
    if (!webrtc || !pc || this.closed) return;

    if (signal.kind === 'offer') {
      await pc.setRemoteDescription(new webrtc.RTCSessionDescription({ type: 'offer', sdp: signal.sdp }));
      await this.flushCandidates();
      const answer = (await pc.createAnswer()) as { sdp: string; type: string };
      await pc.setLocalDescription(answer);
      this.events.onSignal({ kind: 'answer', sdp: answer.sdp });
      return;
    }
    if (signal.kind === 'answer') {
      await pc.setRemoteDescription(new webrtc.RTCSessionDescription({ type: 'answer', sdp: signal.sdp }));
      await this.flushCandidates();
      return;
    }
    if (!pc.remoteDescription) {
      this.pendingCandidates.push(signal);
      return;
    }
    await this.addCandidate(signal);
  }

  private async addCandidate(signal: Extract<CallSignal, { kind: 'candidate' }>): Promise<void> {
    const webrtc = getWebRTC();
    if (!webrtc || !this.pc) return;
    try {
      await this.pc.addIceCandidate(
        new webrtc.RTCIceCandidate({
          candidate: signal.candidate,
          sdpMid: signal.sdpMid,
          sdpMLineIndex: signal.sdpMLineIndex,
        }),
      );
    } catch {
      // A candidate for a transport that was already closed; safe to ignore.
    }
  }

  private async flushCandidates(): Promise<void> {
    const queued = this.pendingCandidates;
    this.pendingCandidates = [];
    for (const candidate of queued) await this.addCandidate(candidate);
  }

  /** Tries to reconnect a dropped call; reports failure if it is still down after 25 seconds. */
  private scheduleRecovery(delayMs: number): void {
    if (this.recoveryTimer) clearTimeout(this.recoveryTimer);
    this.recoveryTimer = setTimeout(() => {
      this.recoveryTimer = null;
      const state = this.pc?.connectionState;
      if (this.closed || state === 'connected') return;
      if (this.offerer) void this.createOffer(true).catch(() => undefined);
    }, delayMs);
    if (!this.giveUpTimer) {
      this.giveUpTimer = setTimeout(() => {
        this.giveUpTimer = null;
        if (!this.closed && this.pc?.connectionState !== 'connected') this.events.onState('failed');
      }, 25_000);
    }
  }

  private clearRecovery(): void {
    if (this.recoveryTimer) clearTimeout(this.recoveryTimer);
    if (this.giveUpTimer) clearTimeout(this.giveUpTimer);
    this.recoveryTimer = null;
    this.giveUpTimer = null;
  }

  /** The signalling connection came back: if the call is down, try again straight away. */
  nudge(): void {
    const state = this.pc?.connectionState;
    if (!this.closed && (state === 'disconnected' || state === 'failed')) this.scheduleRecovery(0);
  }

  /** The microphone track, shared with the captions link. */
  audioTrack(): MediaStreamTrack | null {
    return this.local?.getAudioTracks()[0] ?? null;
  }

  setMuted(muted: boolean): void {
    this.local?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  setCameraOff(off: boolean): void {
    this.local?.getVideoTracks().forEach((track) => {
      track.enabled = !off;
    });
  }

  /** Flips between the front and back camera. Returns true when the front camera is active. */
  async switchCamera(): Promise<boolean> {
    const track = this.local?.getVideoTracks()[0];
    if (!track) return this.frontCamera;
    this.frontCamera = !this.frontCamera;
    await track.applyConstraints({ facingMode: this.frontCamera ? 'user' : 'environment' });
    return this.frontCamera;
  }

  setSpeaker(on: boolean): void {
    callAudio.setSpeaker(on);
  }

  private startStats(): void {
    if (this.statsTimer) return;
    this.statsTimer = setInterval(() => {
      void this.sampleStats();
    }, 3000);
  }

  private async sampleStats(): Promise<void> {
    const pc = this.pc;
    if (!pc) return;
    try {
      const report = (await pc.getStats()) as { forEach: (visit: (entry: StatsEntry) => void) => void };
      let rtt = 0;
      let lost = 0;
      let received = 0;
      report.forEach((entry) => {
        if (entry.type === 'candidate-pair' && entry.state === 'succeeded' && entry.currentRoundTripTime) {
          rtt = Math.max(rtt, entry.currentRoundTripTime);
        }
        if (entry.type === 'inbound-rtp') {
          lost += entry.packetsLost ?? 0;
          received += entry.packetsReceived ?? 0;
        }
      });
      const deltaLost = Math.max(0, lost - this.lastLost);
      const deltaReceived = Math.max(0, received - this.lastReceived);
      this.lastLost = lost;
      this.lastReceived = received;
      const total = deltaLost + deltaReceived;
      const lossRate = total > 0 ? deltaLost / total : 0;
      const quality: ConnectionQuality =
        rtt > 0.45 || lossRate > 0.1 ? 'poor' : rtt > 0.2 || lossRate > 0.03 ? 'fair' : 'good';
      this.events.onQuality(quality);
    } catch {
      // Stats are best-effort; the connection state events remain authoritative.
    }
  }

  /** Releases the camera, microphone and connection. */
  close(): void {
    this.screen?.getTracks().forEach((each) => each.stop());
    this.screen = null;
    if (this.closed) return;
    this.closed = true;
    if (this.statsTimer) clearInterval(this.statsTimer);
    this.statsTimer = null;
    this.clearRecovery();
    this.local?.getTracks().forEach((track) => track.stop());
    this.local?.release();
    this.local = null;
    this.pc?.close();
    this.pc = null;
    callAudio.stop();
  }
}

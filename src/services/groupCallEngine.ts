import type { MediaStream, RTCPeerConnection } from 'react-native-webrtc';

import type { CallSignal, CallType, IceServer } from '@/types/shared';

import { captureScreen, reoffer, sendPicture } from './screenShare';
import { callAudio, getWebRTC } from './webrtc';

export type PeerLinkState = 'connecting' | 'connected' | 'reconnecting' | 'failed';

export interface GroupCallEngineEvents {
  onSignal: (to: string, signal: CallSignal) => void;
  onLocalStream: (url: string | null) => void;
  onPeerStream: (peerId: string, url: string | null, hasVideo: boolean) => void;
  onPeerState: (peerId: string, state: PeerLinkState) => void;
}

type Candidate = Extract<CallSignal, { kind: 'candidate' }>;

interface Link {
  pc: RTCPeerConnection;
  /** This side made the offer, so it also leads any reconnection. */
  offerer: boolean;
  pending: Candidate[];
  queue: Promise<void>;
  recovery: ReturnType<typeof setTimeout> | null;
  giveUp: ReturnType<typeof setTimeout> | null;
}

/**
 * A call with several people: one microphone/camera stream shared by one connection to each
 * other participant (a mesh). Whoever joins later makes the offers, so two sides never offer at once.
 */
export class GroupCallEngine {
  private local: MediaStream | null = null;
  private links = new Map<string, Link>();
  private iceServers: IceServer[] = [];
  private closed = false;
  private frontCamera = true;

  constructor(
    private readonly type: CallType,
    private readonly events: GroupCallEngineEvents,
  ) {}

  async start(iceServers: IceServer[]): Promise<void> {
    const webrtc = getWebRTC();
    if (!webrtc) throw new Error('WebRTC is not available in this build');
    this.iceServers = iceServers;
    const stream = await webrtc.mediaDevices.getUserMedia({
      audio: true,
      // Smaller video than one-to-one: every frame is sent once per person.
      video: this.type === 'video' ? { facingMode: 'user', width: 480, height: 360, frameRate: 15 } : false,
    });
    if (this.closed) {
      stream.getTracks().forEach((track) => track.stop());
      stream.release();
      return;
    }
    this.local = stream;
    this.events.onLocalStream(this.type === 'video' ? stream.toURL() : null);
    callAudio.start(this.type);
  }

  private link(peerId: string, offerer: boolean): Link {
    const existing = this.links.get(peerId);
    if (existing) return existing;
    const webrtc = getWebRTC();
    if (!webrtc || !this.local) throw new Error('Call not started');
    const pc = new webrtc.RTCPeerConnection({ iceServers: this.iceServers, bundlePolicy: 'max-bundle' });
    const local = this.local;
    local.getTracks().forEach((track) => pc.addTrack(track, local));
    const link: Link = { pc, offerer, pending: [], queue: Promise.resolve(), recovery: null, giveUp: null };
    this.links.set(peerId, link);

    pc.addEventListener('icecandidate', (event) => {
      const candidate = event.candidate;
      if (!candidate || !candidate.candidate) return;
      this.events.onSignal(peerId, {
        kind: 'candidate',
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid ?? null,
        sdpMLineIndex: candidate.sdpMLineIndex ?? null,
      });
    });
    pc.addEventListener('track', (event) => {
      const remote = event.streams[0];
      if (remote) this.events.onPeerStream(peerId, remote.toURL(), remote.getVideoTracks().length > 0);
    });
    pc.addEventListener('connectionstatechange', () => {
      switch (pc.connectionState) {
        case 'connected':
          this.clearRecovery(link);
          this.events.onPeerState(peerId, 'connected');
          break;
        case 'disconnected':
          this.events.onPeerState(peerId, 'reconnecting');
          this.scheduleRecovery(peerId, link, 2500);
          break;
        case 'failed':
          this.events.onPeerState(peerId, 'reconnecting');
          this.scheduleRecovery(peerId, link, 0);
          break;
        default:
          break;
      }
    });
    this.events.onPeerState(peerId, 'connecting');
    return link;
  }

  /** Connects to someone already in the call (this side just joined). */
  async connectTo(peerId: string, iceRestart = false): Promise<void> {
    if (this.closed) return;
    const link = this.link(peerId, true);
    link.offerer = true;
    const offer = (await link.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: this.type === 'video',
      iceRestart,
    })) as { sdp: string; type: string };
    await link.pc.setLocalDescription(offer);
    this.events.onSignal(peerId, { kind: 'offer', sdp: offer.sdp });
  }

  /** Applies a signal from one person, in arrival order for that person. */
  handleSignal(from: string, signal: CallSignal): Promise<void> {
    if (this.closed || !this.local) return Promise.resolve();
    // An offer from someone new means they joined after us; anything else needs an existing link.
    if (!this.links.has(from) && signal.kind !== 'offer') return Promise.resolve();
    const link = this.link(from, false);
    const next = link.queue.then(() => this.apply(from, link, signal));
    link.queue = next.catch(() => undefined);
    return next;
  }

  private async apply(from: string, link: Link, signal: CallSignal): Promise<void> {
    const webrtc = getWebRTC();
    if (!webrtc || this.closed) return;
    const { pc } = link;
    if (signal.kind === 'offer') {
      await pc.setRemoteDescription(new webrtc.RTCSessionDescription({ type: 'offer', sdp: signal.sdp }));
      await this.flush(link);
      const answer = (await pc.createAnswer()) as { sdp: string; type: string };
      await pc.setLocalDescription(answer);
      this.events.onSignal(from, { kind: 'answer', sdp: answer.sdp });
      return;
    }
    if (signal.kind === 'answer') {
      await pc.setRemoteDescription(new webrtc.RTCSessionDescription({ type: 'answer', sdp: signal.sdp }));
      await this.flush(link);
      return;
    }
    if (!pc.remoteDescription) {
      link.pending.push(signal);
      return;
    }
    await this.addCandidate(link, signal);
  }

  private async addCandidate(link: Link, signal: Candidate): Promise<void> {
    const webrtc = getWebRTC();
    if (!webrtc) return;
    try {
      await link.pc.addIceCandidate(
        new webrtc.RTCIceCandidate({ candidate: signal.candidate, sdpMid: signal.sdpMid, sdpMLineIndex: signal.sdpMLineIndex }),
      );
    } catch {
      // A candidate for a transport that was already closed; safe to ignore.
    }
  }

  private async flush(link: Link): Promise<void> {
    const queued = link.pending;
    link.pending = [];
    for (const candidate of queued) await this.addCandidate(link, candidate);
  }

  private scheduleRecovery(peerId: string, link: Link, delayMs: number): void {
    if (link.recovery) clearTimeout(link.recovery);
    link.recovery = setTimeout(() => {
      link.recovery = null;
      if (this.closed || this.links.get(peerId) !== link || link.pc.connectionState === 'connected') return;
      if (link.offerer) void this.connectTo(peerId, true).catch(() => undefined);
    }, delayMs);
    if (!link.giveUp) {
      link.giveUp = setTimeout(() => {
        link.giveUp = null;
        if (!this.closed && this.links.get(peerId) === link && link.pc.connectionState !== 'connected') {
          this.events.onPeerState(peerId, 'failed');
        }
      }, 25_000);
    }
  }

  private clearRecovery(link: Link): void {
    if (link.recovery) clearTimeout(link.recovery);
    if (link.giveUp) clearTimeout(link.giveUp);
    link.recovery = null;
    link.giveUp = null;
  }

  /** The signalling connection came back: retry any dropped links now. */
  nudge(): void {
    for (const [peerId, link] of this.links) {
      const state = link.pc.connectionState;
      if (state === 'disconnected' || state === 'failed') this.scheduleRecovery(peerId, link, 0);
    }
  }

  /** Someone left: close their connection. */
  drop(peerId: string): void {
    const link = this.links.get(peerId);
    if (!link) return;
    this.clearRecovery(link);
    link.pc.close();
    this.links.delete(peerId);
    this.events.onPeerStream(peerId, null, false);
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

  private screen: MediaStream | null = null;

  isSharingScreen(): boolean {
    return this.screen !== null;
  }

  /** Shares the screen with everyone in the call, in place of (or, on a voice call, as) the picture. */
  async startScreenShare(onEnded: () => void): Promise<void> {
    const local = this.local;
    if (!local || this.closed || this.screen) return;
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
    for (const [peerId, link] of this.links) {
      const swapped = await sendPicture(link.pc, local, track);
      if (!swapped) this.events.onSignal(peerId, { kind: 'offer', sdp: await reoffer(link.pc) });
    }
    this.events.onLocalStream(screen.toURL());
  }

  async stopScreenShare(): Promise<void> {
    const screen = this.screen;
    if (!screen) return;
    this.screen = null;
    const camera = this.local?.getVideoTracks()[0] ?? null;
    for (const link of this.links.values()) {
      if (this.local) await sendPicture(link.pc, this.local, camera).catch(() => undefined);
    }
    screen.getTracks().forEach((each) => each.stop());
    screen.release();
    this.events.onLocalStream(camera && this.local ? this.local.toURL() : null);
  }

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

  close(): void {
    this.screen?.getTracks().forEach((each) => each.stop());
    this.screen = null;
    if (this.closed) return;
    this.closed = true;
    for (const peerId of [...this.links.keys()]) this.drop(peerId);
    this.local?.getTracks().forEach((track) => track.stop());
    this.local?.release();
    this.local = null;
    callAudio.stop();
  }
}

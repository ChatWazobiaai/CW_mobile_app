import type { MediaStreamTrack, RTCPeerConnection } from 'react-native-webrtc';

import type { CaptionToken } from '@/types/shared';

import { getWebRTC } from './webrtc';

export interface CaptionEvents {
  /** Words so far in the current sentence, or the whole sentence once `final`. */
  onText: (segmentId: string, text: string, final: boolean) => void;
  onError: () => void;
}

interface RealtimeEvent {
  type: string;
  item_id?: string;
  delta?: string;
  transcript?: string;
}

/**
 * Turns this phone's own microphone into text during a call. The same microphone track that
 * feeds the call is sent over a second WebRTC link to OpenAI's speech-to-text, using a short-lived
 * key from our server. Only the text leaves; the call itself is untouched.
 */
export class CaptionLink {
  private pc: RTCPeerConnection | null = null;
  private closed = false;
  private readonly segments = new Map<string, string>();

  constructor(private readonly events: CaptionEvents) {}

  async start(track: MediaStreamTrack, token: CaptionToken): Promise<void> {
    const webrtc = getWebRTC();
    if (!webrtc) throw new Error('WebRTC is not available in this build');
    const pc = new webrtc.RTCPeerConnection({ iceServers: [] });
    this.pc = pc;
    const stream = new webrtc.MediaStream([track]);
    pc.addTrack(track, stream);

    const channel = pc.createDataChannel('oai-events');
    channel.addEventListener('message', (event: { data: unknown }) => {
      if (typeof event.data !== 'string') return;
      try {
        this.handle(JSON.parse(event.data) as RealtimeEvent);
      } catch {
        // Not an event we read.
      }
    });
    pc.addEventListener('connectionstatechange', () => {
      if (!this.closed && pc.connectionState === 'failed') this.events.onError();
    });

    const offer = (await pc.createOffer({ offerToReceiveAudio: false, offerToReceiveVideo: false })) as { sdp: string; type: string };
    await pc.setLocalDescription(offer);
    const response = await fetch('https://api.openai.com/v1/realtime/calls', {
      method: 'POST',
      body: offer.sdp,
      headers: { Authorization: `Bearer ${token.clientSecret}`, 'Content-Type': 'application/sdp' },
    });
    if (!response.ok) throw new Error(`Captions link refused (${response.status})`);
    const answer = await response.text();
    if (this.closed) return;
    await pc.setRemoteDescription(new webrtc.RTCSessionDescription({ type: 'answer', sdp: answer }));
  }

  private handle(event: RealtimeEvent): void {
    const id = event.item_id;
    if (!id) return;
    if (event.type === 'conversation.item.input_audio_transcription.delta' && event.delta) {
      const text = (this.segments.get(id) ?? '') + event.delta;
      this.segments.set(id, text);
      this.events.onText(id, text, false);
    } else if (event.type === 'conversation.item.input_audio_transcription.completed') {
      const text = (event.transcript ?? this.segments.get(id) ?? '').trim();
      this.segments.delete(id);
      if (text) this.events.onText(id, text, true);
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    // Closing the link leaves the shared microphone track running for the call.
    this.pc?.close();
    this.pc = null;
  }
}

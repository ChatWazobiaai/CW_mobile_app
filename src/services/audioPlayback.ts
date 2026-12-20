import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useSyncExternalStore } from 'react';

export interface PlaybackState {
  /** Identifier of what is loaded (a message id plus variant), or null. */
  key: string | null;
  playing: boolean;
  positionMs: number;
  durationMs: number;
}

const idle: PlaybackState = { key: null, playing: false, positionMs: 0, durationMs: 0 };

let state: PlaybackState = idle;
let player: AudioPlayer | null = null;
let subscription: { remove: () => void } | null = null;
const listeners = new Set<() => void>();

function publish(next: PlaybackState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

function release(): void {
  subscription?.remove();
  subscription = null;
  if (player) {
    try {
      player.pause();
      player.remove();
    } catch {
      // The native player may already be gone; nothing to release.
    }
  }
  player = null;
}

/** Stops whatever is playing. Safe to call when nothing is. */
export function stopPlayback(): void {
  release();
  if (state.key !== null) publish(idle);
}

/** Plays `url`, or toggles pause/resume when `key` is already loaded. One sound plays at a time. */
export async function togglePlayback(key: string, url: string): Promise<void> {
  if (state.key === key && player) {
    if (player.playing) player.pause();
    else {
      if (state.durationMs > 0 && state.positionMs >= state.durationMs - 150) await player.seekTo(0);
      player.play();
    }
    return;
  }
  release();
  await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  const created = createAudioPlayer({ uri: url }, { updateInterval: 80 });
  player = created;
  publish({ key, playing: false, positionMs: 0, durationMs: 0 });
  subscription = created.addListener('playbackStatusUpdate', (status) => {
    if (player !== created) return;
    const durationMs = Math.max(0, Math.round((status.duration || 0) * 1000));
    if (status.didJustFinish) {
      publish({ key, playing: false, positionMs: durationMs, durationMs });
      return;
    }
    if (pendingSeek !== null && durationMs > 0) {
      const fraction = pendingSeek;
      pendingSeek = null;
      void created.seekTo((durationMs / 1000) * fraction);
    }
    publish({ key, playing: status.playing, positionMs: Math.round((status.currentTime || 0) * 1000), durationMs });
  });
  created.play();
}

let pendingSeek: number | null = null;

/** Starts `url` (stopping whatever plays) and jumps to `fraction` of it as soon as its length is known. */
export async function playFrom(key: string, url: string, fraction: number): Promise<void> {
  release();
  if (state.key !== null) publish(idle);
  pendingSeek = fraction > 0.02 && fraction < 0.98 ? fraction : null;
  await togglePlayback(key, url);
}

export async function seekPlayback(key: string, fraction: number): Promise<void> {
  if (state.key !== key || !player || state.durationMs <= 0) return;
  const clamped = Math.min(1, Math.max(0, fraction));
  await player.seekTo((state.durationMs / 1000) * clamped);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Playback state for one item; other items always read as idle. */
export function usePlayback(key: string): PlaybackState {
  const snapshot = useSyncExternalStore(subscribe, () => state);
  return snapshot.key === key ? snapshot : idle;
}

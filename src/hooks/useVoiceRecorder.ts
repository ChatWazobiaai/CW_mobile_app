import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { stopPlayback } from '@/services/audioPlayback';
import { levelFromDecibels, resample } from '@/utils/waveform';

export interface VoiceNote {
  uri: string;
  durationMs: number;
  /** 0..1 amplitudes for the waveform drawn in the chat. */
  waveform: number[];
}

const WAVEFORM_BARS = 40;
const LIVE_BARS = 28;

export interface VoiceRecorder {
  recording: boolean;
  durationMs: number;
  /** Most recent input levels while recording. */
  live: number[];
  start: () => Promise<'started' | 'denied' | 'failed'>;
  /** Stops and returns the note, or null when nothing usable was recorded. */
  finish: () => Promise<VoiceNote | null>;
  cancel: () => Promise<void>;
}

export function useVoiceRecorder(): VoiceRecorder {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 90);
  const [recording, setRecording] = useState(false);
  const [live, setLive] = useState<number[]>([]);
  const samples = useRef<number[]>([]);
  const lastDuration = useRef(0);

  useEffect(() => {
    if (!recording || !state.isRecording) return;
    lastDuration.current = state.durationMillis;
    const level = levelFromDecibels(state.metering);
    samples.current.push(level);
    setLive(samples.current.slice(-LIVE_BARS));
  }, [recording, state.durationMillis, state.isRecording, state.metering]);

  const start = useCallback<VoiceRecorder['start']>(async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) return 'denied';
    try {
      stopPlayback();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      samples.current = [];
      lastDuration.current = 0;
      setLive([]);
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
      return 'started';
    } catch {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
      return 'failed';
    }
  }, [recorder]);

  const stop = useCallback(async (): Promise<string | null> => {
    setRecording(false);
    // The native recorder may already be released (the screen closed): then there is nothing to stop or keep.
    try {
      await recorder.stop();
      return recorder.uri ?? null;
    } catch {
      return null;
    } finally {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    }
  }, [recorder]);

  const finish = useCallback<VoiceRecorder['finish']>(async () => {
    const uri = await stop();
    const durationMs = lastDuration.current;
    if (!uri || durationMs < 600) return null;
    return { uri, durationMs, waveform: resample(samples.current, WAVEFORM_BARS) };
  }, [stop]);

  const cancel = useCallback(async () => {
    await stop();
    samples.current = [];
    setLive([]);
  }, [stop]);

  return { recording, durationMs: recording ? state.durationMillis : 0, live, start, finish, cancel };
}

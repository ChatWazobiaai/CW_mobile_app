import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { Mic, Square, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SabiOrb } from '@/components/assistant/SabiOrb';
import { BoldText, MediumText, RegularText, Screen } from '@/components/ui';
import { setSabiPersona, useSabiPersona } from '@/hooks/useSabiPersona';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { stopPlayback, togglePlayback, usePlayback } from '@/services/audioPlayback';
import { localFile, uploadFile } from '@/services/uploads';
import { colors, radius } from '@/theme';
import { formatDuration } from '@/utils/time';

const avatar = require('../assets/images/ai.png');
const uncleAvatar = require('../assets/images/uncle-sabi.png');
const REPLY_LANGUAGE_KEY = 'auntySabi.replyLanguage';
const DANGER = '#E5383B';

type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';

/** Talk to Sabi out loud: tap, speak, and Sabi answers in their own voice, with the words on screen. */
export default function SabiTalkScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const persona = useSabiPersona();
  const params = useLocalSearchParams<{ threadId?: string }>();
  const recorder = useVoiceRecorder();
  const [threadId, setThreadId] = useState<string | null>(params.threadId ?? null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [heard, setHeard] = useState('');
  const [answer, setAnswer] = useState('');
  const [speechKey, setSpeechKey] = useState<string | null>(null);
  const playback = usePlayback(speechKey ?? '');
  const startedSpeaking = useRef(false);

  const face = persona === 'uncle' ? uncleAvatar : avatar;
  const name = persona === 'uncle' ? t('assistant.uncleTitle') : t('assistant.title');

  // Without a topic to talk in, start a new one.
  useEffect(() => {
    if (threadId) return;
    api
      .createAssistantThread()
      .then((thread) => setThreadId(thread._id))
      .catch((error: unknown) => toast.showError(toApiError(error).code));
  }, [threadId, toast]);

  // Back to "tap to talk" once Sabi's voice finishes.
  useEffect(() => {
    if (phase !== 'speaking') return;
    if (playback.playing) startedSpeaking.current = true;
    else if (startedSpeaking.current) {
      startedSpeaking.current = false;
      setPhase('idle');
    }
  }, [phase, playback.playing]);

  // Leaving the screen stops Sabi's voice and any recording.
  useEffect(
    () => () => {
      stopPlayback();
    },
    [],
  );

  const listen = async () => {
    stopPlayback();
    const result = await recorder.start();
    if (result === 'denied') toast.show(t('assistant.talkMicDenied'), 'warning');
    else if (result === 'started') setPhase('listening');
  };

  const send = async () => {
    const note = await recorder.finish();
    if (!note) {
      setPhase('idle');
      return;
    }
    if (!threadId) return;
    setPhase('thinking');
    setHeard('');
    setAnswer('');
    try {
      const upload = await uploadFile(localFile(note.uri, 'audio/mp4', 'audio/mp4'), 'voice');
      const language = await AsyncStorage.getItem(REPLY_LANGUAGE_KEY);
      const result = await api.askAssistant(threadId, '', [], language || null, persona, upload.path);
      const question = result.messages.find((item) => item.role === 'user');
      const reply = result.messages.find((item) => item.role === 'assistant');
      setHeard(question?.content ?? '');
      setAnswer(reply?.content ?? '');
      if (!reply) {
        setPhase('idle');
        return;
      }
      const url = await api.sabiSpeech(persona, reply._id);
      const key = `talk:${persona}:${reply._id}`;
      setSpeechKey(key);
      startedSpeaking.current = false;
      setPhase('speaking');
      await togglePlayback(key, url);
    } catch (error) {
      toast.showError(toApiError(error).code);
      setPhase('idle');
    }
  };

  const press = () => {
    if (phase === 'listening') void send();
    else if (phase === 'speaking') {
      stopPlayback();
      void listen();
    } else if (phase === 'idle') void listen();
  };

  const status =
    phase === 'listening'
      ? t('assistant.talkListening')
      : phase === 'thinking'
        ? t(persona === 'uncle' ? 'assistant.uncleThinking' : 'assistant.thinking')
        : phase === 'speaking'
          ? t('assistant.talkSpeaking', { name })
          : t('assistant.talkTap');

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.top}>
        {/* Who you are talking to; switching is only allowed between turns. */}
        <View style={styles.switch} accessibilityRole="tablist">
          {(['aunty', 'uncle'] as const).map((option) => {
            const on = persona === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="tab"
                accessibilityState={{ selected: on, disabled: phase !== 'idle' }}
                disabled={phase !== 'idle'}
                onPress={() => setSabiPersona(option)}
                style={[styles.switchOption, on ? styles.switchOn : null]}
              >
                <MediumText fontSize={13} color={on ? colors.black : colors.white}>
                  {option === 'uncle' ? t('assistant.uncleTitle') : t('assistant.title')}
                </MediumText>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('assistant.talkEnd')}
          onPress={() => {
            if (recorder.recording) void recorder.cancel();
            stopPlayback();
            router.back();
          }}
          style={({ pressed }) => [styles.close, pressed ? styles.pressed : null]}
        >
          <X size={20} color={colors.white} />
        </Pressable>
      </View>

      <View style={styles.stage}>
        <SabiOrb source={face} size={150} thinking={phase === 'thinking' || phase === 'speaking'} />
        <BoldText fontSize={26} center style={styles.name}>
          {name}
        </BoldText>
        <View style={styles.status} accessibilityLiveRegion="polite">
          {phase === 'listening' ? <View style={styles.liveDot} /> : null}
          <MediumText fontSize={14} color={colors.gray}>
            {status}
            {phase === 'listening' ? `  ${formatDuration(recorder.durationMs)}` : ''}
          </MediumText>
        </View>
        {phase === 'listening' ? (
          <View style={styles.levels} importantForAccessibility="no-hide-descendants">
            {Array.from({ length: 28 }, (_, index) => {
              const level = recorder.live[index] ?? 0;
              return <View key={index} style={[styles.level, { height: 6 + level * 46 }]} />;
            })}
          </View>
        ) : null}
      </View>

      {/* What you said and what Sabi answered, as captions. */}
      <ScrollView style={styles.captions} contentContainerStyle={styles.captionsInner} showsVerticalScrollIndicator={false}>
        {heard ? (
          <RegularText fontSize={14} color={colors.gray} center>
            {t('assistant.talkYouSaid')} “{heard}”
          </RegularText>
        ) : null}
        {answer ? (
          <RegularText fontSize={17} color={colors.white} center style={styles.answer}>
            {answer}
          </RegularText>
        ) : null}
      </ScrollView>

      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={phase === 'listening' ? t('assistant.talkSend') : t('assistant.talkTap')}
          accessibilityState={{ busy: phase === 'thinking' }}
          disabled={phase === 'thinking' || !threadId}
          onPress={press}
          style={({ pressed }) => [
            styles.mic,
            phase === 'listening' ? styles.micLive : null,
            phase === 'thinking' ? styles.micBusy : null,
            pressed ? styles.pressed : null,
          ]}
        >
          {phase === 'listening' ? <Square size={26} color={colors.pureWhite} fill={colors.pureWhite} /> : <Mic size={30} color={colors.black} />}
        </Pressable>
        <RegularText fontSize={12} color={colors.gray} center>
          {phase === 'listening' ? t('assistant.talkSend') : t('assistant.talkHint')}
        </RegularText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  switch: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.pill, backgroundColor: colors.card },
  switchOption: { height: 34, paddingHorizontal: 14, borderRadius: 17, justifyContent: 'center' },
  switchOn: { backgroundColor: colors.pureWhite },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  stage: { alignItems: 'center', paddingTop: 24, gap: 6 },
  name: { marginTop: 8 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 22 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: DANGER },
  levels: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 56, marginTop: 8 },
  level: { width: 4, borderRadius: 2, backgroundColor: colors.pureWhite },
  captions: { flex: 1, marginTop: 12 },
  captionsInner: { gap: 14, paddingHorizontal: 8, paddingBottom: 12 },
  answer: { lineHeight: 26 },
  controls: { alignItems: 'center', gap: 10, paddingBottom: 18, paddingTop: 8 },
  mic: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  micLive: { backgroundColor: DANGER },
  micBusy: { opacity: 0.4 },
});

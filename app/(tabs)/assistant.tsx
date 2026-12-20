import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { AudioLines, Camera, Check, Copy, Images, Languages, LoaderCircle, MessagesSquare, Paperclip, Pause, PencilLine, Plus, Sparkles, SquarePen, Trash2, Volume2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { AttachmentTile, type Tile } from '@/components/assistant/AttachmentTiles';
import { SabiOrb } from '@/components/assistant/SabiOrb';
import { TypingBubbles } from '@/components/assistant/TypingBubbles';
import { Composer } from '@/components/chat/Composer';
import { ImageViewer } from '@/components/chat/ImageViewer';
import { LanguageSheet } from '@/components/LanguagePicker';
import { BoldText, IconButton, MediumText, RegularText, Screen, ShimmerBubbles } from '@/components/ui';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useLanguageName } from '@/hooks/useLanguageName';
import { usePickMedia, type PickedMedia } from '@/hooks/usePickMedia';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { setSabiPersona, useSabiPersona } from '@/hooks/useSabiPersona';
import { api, toApiError, type SabiPersona } from '@/services/api';
import { playFrom, seekPlayback, togglePlayback, usePlayback } from '@/services/audioPlayback';
import { formatDuration } from '@/utils/time';
import { uploadFile } from '@/services/uploads';
import { colors, radius } from '@/theme';
import type { AssistantAttachment, AssistantMessage, AssistantThread } from '@/types/shared';

const avatar = require('../../assets/images/ai.png');
/** Uncle Sabi wears the face from the call screen. */
const uncleAvatar = require('../../assets/images/uncle-sabi.png');

const MAX_ATTACHMENTS = 4;
const REPLY_LANGUAGE_KEY = 'auntySabi.replyLanguage';

/** Plays a reply in the chosen Sabi's voice, with a bar you can tap or drag to move through it. */
function ListenButton({ id, persona, label }: { id: string; persona: SabiPersona; label: string }) {
  const toast = useToast();
  const key = `sabi:${persona}:${id}`;
  const playback = usePlayback(key);
  const [preparing, setPreparing] = useState(false);
  // One recording per voice: switching Sabi must never replay the other one's voice.
  const [urls, setUrls] = useState<Partial<Record<SabiPersona, string>>>({});
  const url = urls[persona] ?? null;
  /** What was playing, and where, so a switch of Sabi carries on in the new voice at once. */
  const handoff = useRef<{ persona: SabiPersona; fraction: number } | null>(null);
  const [width, setWidth] = useState(0);
  /** While dragging, the bar follows the finger instead of the player. */
  const [dragging, setDragging] = useState<number | null>(null);
  const loaded = playback.key === key && playback.durationMs > 0;
  const playing = playback.key === key && playback.playing;
  const fraction = dragging ?? (loaded ? Math.min(1, playback.positionMs / playback.durationMs) : 0);

  const listen = async () => {
    if (preparing) return;
    if (url) {
      await togglePlayback(key, url).catch(() => undefined);
      return;
    }
    setPreparing(true);
    try {
      const fresh = await api.sabiSpeech(persona, id);
      setUrls((current) => ({ ...current, [persona]: fresh }));
      await togglePlayback(key, fresh);
    } catch (error) {
      toast.showError(toApiError(error).code);
    }
    setPreparing(false);
  };

  const personaNow = useRef(persona);
  useEffect(() => {
    personaNow.current = persona;
  }, [persona]);
  // Sabi switched while this reply was playing: carry on straight away in the new voice.
  useEffect(() => {
    const previous = handoff.current;
    if (!previous || previous.persona === persona) return;
    handoff.current = null;
    const nextKey = `sabi:${persona}:${id}`;
    const wanted = persona;
    const cached = urls[wanted];
    const load = cached ? Promise.resolve(cached) : api.sabiSpeech(wanted, id);
    load
      .then((ready) => {
        setUrls((current) => ({ ...current, [wanted]: ready }));
        // Switched again while it loaded: the newer switch takes over.
        if (personaNow.current !== wanted) return undefined;
        return playFrom(nextKey, ready, previous.fraction);
      })
      .catch((error: unknown) => toast.showError(toApiError(error).code));
  }, [id, persona, toast, urls]);

  // Remember what plays; while it does, get the other Sabi's voice ready so a switch is instant.
  const other: SabiPersona = persona === 'uncle' ? 'aunty' : 'uncle';
  useEffect(() => {
    if (playing) handoff.current = { persona, fraction };
    else if (handoff.current?.persona === persona) handoff.current = null;
  }, [fraction, persona, playing]);
  useEffect(() => {
    if (!playing || urls[other]) return;
    let cancelled = false;
    api
      .sabiSpeech(other, id)
      .then((ready) => {
        if (!cancelled) setUrls((current) => ({ ...current, [other]: ready }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [id, other, playing, urls]);

  const at = (x: number) => (width > 0 ? Math.min(1, Math.max(0, x / width)) : 0);
  const finish = (x: number) => {
    setDragging(null);
    void seekPlayback(key, at(x));
  };

  return (
    <View style={styles.listenRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: playing, busy: preparing }}
        hitSlop={8}
        onPress={() => void listen()}
        style={({ pressed }) => [styles.listen, pressed ? styles.pressed : null]}
      >
        {preparing ? (
          <LoaderCircle size={15} color={colors.white} />
        ) : playing ? (
          <Pause size={15} color={colors.white} fill={colors.white} />
        ) : (
          <Volume2 size={15} color={colors.white} />
        )}
        {loaded ? null : (
          <MediumText fontSize={12} color={colors.white}>
            {label}
          </MediumText>
        )}
      </Pressable>
      {loaded ? (
        <>
          <View
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(event) =>
              void seekPlayback(key, fraction + (event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))
            }
            hitSlop={{ top: 14, bottom: 14 }}
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(event) => setDragging(at(event.nativeEvent.locationX))}
            onResponderMove={(event) => setDragging(at(event.nativeEvent.locationX))}
            onResponderRelease={(event) => finish(event.nativeEvent.locationX)}
            onResponderTerminate={() => setDragging(null)}
            style={styles.seek}
          >
            <View style={styles.seekTrack}>
              <View style={[styles.seekFill, { width: `${fraction * 100}%` }]} />
            </View>
            <View style={[styles.seekThumb, { left: Math.max(0, fraction * width - 7) }]} />
          </View>
          <RegularText fontSize={11} color={colors.gray} style={styles.seekTime}>
            {formatDuration(fraction * playback.durationMs)} / {formatDuration(playback.durationMs)}
          </RegularText>
        </>
      ) : null}
    </View>
  );
}

/** Copies a reply, and shows a tick for a moment. */
function CopyButton({ text, label, doneLabel }: { text: string; label: string; doneLabel: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 1500);
    return () => clearTimeout(timer);
  }, [done]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={done ? doneLabel : label}
      hitSlop={8}
      onPress={() => void Clipboard.setStringAsync(text).then(() => setDone(true))}
      style={({ pressed }) => [styles.action, pressed ? styles.pressed : null]}
    >
      {done ? <Check size={15} color={colors.white} /> : <Copy size={15} color={colors.white} />}
    </Pressable>
  );
}

/** Who is speaking, above each reply: the face, the name and a small AI mark. */
function SabiByline({ source, name }: { source: number; name: string }) {
  return (
    <View style={styles.byline}>
      <Image source={source} style={styles.bylineAvatar} />
      <BoldText fontSize={14}>{name}</BoldText>
      <View style={styles.aiBadge}>
        <Sparkles size={10} color={colors.black} />
        <BoldText fontSize={10} color={colors.black}>
          AI
        </BoldText>
      </View>
    </View>
  );
}

/** Bubble tiles for sent attachments; local previews stand in until the server copy arrives. */
const toTiles = (messageId: string, attachments: AssistantAttachment[]): Tile[] =>
  attachments.map((item, index) => ({
    key: `${messageId}-${index}`,
    kind: item.kind,
    preview: item.kind === 'image' ? item.url : item.posterUrl,
    durationMs: item.durationMs,
  }));

export default function AssistantScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const dialog = useDialog();
  const [threads, setThreads] = useState<AssistantThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [loading, setLoading] = useState(true);
  /** The topic waiting on a reply, so switching tabs mid-answer does not mix conversations. */
  const [thinkingIn, setThinkingIn] = useState<string | null>(null);
  const thinking = thinkingIn !== null && thinkingIn === activeId;
  const activeRef = useRef<string | null>(null);
  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);
  const [draft, setDraft] = useState('');
  const [picked, setPicked] = useState<PickedMedia[]>([]);
  const [replyLanguage, setReplyLanguage] = useState<string | null>(null);
  const persona = useSabiPersona();
  const [choosingLanguage, setChoosingLanguage] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [showTopics, setShowTopics] = useState(false);
  const list = useRef<FlatList<AssistantMessage>>(null);
  const keyboardVisible = useKeyboardVisible();
  const pickMedia = usePickMedia();
  const languageName = useLanguageName();

  useEffect(() => {
    void AsyncStorage.getItem(REPLY_LANGUAGE_KEY).then((stored) => setReplyLanguage(stored || null));
  }, []);

  const chooseReplyLanguage = (code: string | null) => {
    setReplyLanguage(code);
    setChoosingLanguage(false);
    void (code ? AsyncStorage.setItem(REPLY_LANGUAGE_KEY, code) : AsyncStorage.removeItem(REPLY_LANGUAGE_KEY));
  };

  const choosePersona = (next: SabiPersona) => setSabiPersona(next);

  const openLanguageMenu = () => {
    dialog.show({
      title: t('assistant.replyLanguage'),
      message: t('assistant.replyLanguageHint'),
      actions: [
        { label: t('assistant.autoLanguage'), onPress: () => chooseReplyLanguage(null) },
        { label: t('assistant.chooseLanguage'), icon: <Languages size={18} color={colors.white} />, onPress: () => setChoosingLanguage(true) },
        { label: t('common.cancel'), style: 'cancel' },
      ],
    });
  };

  const addMedia = async (source: 'library' | 'camera') => {
    const room = MAX_ATTACHMENTS - picked.length;
    if (room <= 0) {
      toast.show(t('assistant.attachLimit', { count: MAX_ATTACHMENTS }), 'warning');
      return;
    }
    const media = await pickMedia(source, room);
    if (media.length > 0) setPicked((current) => [...current, ...media].slice(0, MAX_ATTACHMENTS));
  };

  const chooseMedia = () => {
    dialog.show({
      title: t('assistant.attach'),
      actions: [
        { label: t('chat.camera'), icon: <Camera size={18} color={colors.white} />, onPress: () => void addMedia('camera') },
        { label: t('assistant.library'), icon: <Images size={18} color={colors.white} />, onPress: () => void addMedia('library') },
        { label: t('common.cancel'), style: 'cancel' },
      ],
    });
  };

  const openAttachment = (attachment: AssistantAttachment) => {
    if (attachment.kind === 'image') setViewing(attachment.url);
    else void Linking.openURL(attachment.url);
  };

  const openThread = useCallback(
    async (threadId: string) => {
      setActiveId(threadId);
      setMessages([]);
      setLoading(true);
      try {
        const history = await api.assistantHistory(threadId);
        if (activeRef.current === threadId) setMessages(history);
      } catch (error) {
        toast.showError(toApiError(error).code);
      }
      if (activeRef.current === threadId) setLoading(false);
    },
    [toast],
  );

  useEffect(() => {
    api
      .assistantThreads()
      .then((list) => {
        setThreads(list);
        if (list[0]) void openThread(list[0]._id);
      })
      .catch((error: unknown) => {
        setLoading(false);
        toast.showError(toApiError(error).code);
      });
  }, [openThread, toast]);

  const upsertThread = (thread: AssistantThread) =>
    setThreads((current) => [thread, ...current.filter((item) => item._id !== thread._id)]);

  const newTopic = async () => {
    try {
      const thread = await api.createAssistantThread();
      upsertThread(thread);
      setPicked([]);
      setDraft('');
      void openThread(thread._id);
    } catch (error) {
      toast.showError(toApiError(error).code);
    }
  };

  const renameTopic = (thread: AssistantThread) => {
    dialog.show({
      title: t('assistant.renameTopic'),
      input: { placeholder: t('assistant.topicName'), defaultValue: thread.title, maxLength: 60 },
      actions: [
        {
          label: t('common.save'),
          onPress: (title) => {
            if (!title) return;
            api
              .renameAssistantThread(thread._id, title)
              .then((renamed) => setThreads((current) => current.map((item) => (item._id === renamed._id ? renamed : item))))
              .catch((error: unknown) => toast.showError(toApiError(error).code));
          },
        },
        { label: t('common.cancel'), style: 'cancel' },
      ],
    });
  };

  const deleteTopic = (thread: AssistantThread) => {
    dialog.confirm({
      title: t('assistant.deleteTopic'),
      message: t('assistant.deleteTopicConfirm', { name: thread.title || t('assistant.newTopic') }),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        api
          .deleteAssistantThread(thread._id)
          .then((remaining) => {
            setThreads(remaining);
            if (thread._id === activeRef.current && remaining[0]) void openThread(remaining[0]._id);
          })
          .catch((error: unknown) => toast.showError(toApiError(error).code));
      },
    });
  };

  const topicMenu = (thread: AssistantThread) => {
    dialog.show({
      title: thread.title || t('assistant.newTopic'),
      actions: [
        { label: t('assistant.renameTopic'), icon: <PencilLine size={18} color={colors.white} />, onPress: () => renameTopic(thread) },
        { label: t('assistant.deleteTopic'), style: 'destructive', onPress: () => deleteTopic(thread) },
        { label: t('common.cancel'), style: 'cancel' },
      ],
    });
  };

  const ask = async (text: string) => {
    const question = text.trim();
    const media = picked;
    const threadId = activeId;
    if ((!question && media.length === 0) || thinkingIn !== null || !threadId) return;
    const pending: AssistantMessage = {
      _id: `pending-${Date.now()}`,
      threadId,
      role: 'user',
      content: question,
      attachments: media.map((item) => ({
        kind: item.kind,
        url: item.uri,
        posterUrl: null,
        durationMs: item.durationMs,
        width: item.width,
        height: item.height,
      })),
      createdAt: new Date().toISOString(),
    };
    setDraft('');
    setPicked([]);
    setThinkingIn(threadId);
    setMessages((current) => [...current, pending]);
    try {
      const uploads = await Promise.all(media.map((item) => uploadFile(item.file, item.kind)));
      const result = await api.askAssistant(
        threadId,
        question,
        uploads.map((upload) => upload.path),
        replyLanguage,
        persona,
      );
      upsertThread(result.thread);
      if (activeRef.current === threadId) {
        setMessages((current) => [...current.filter((item) => item._id !== pending._id), ...result.messages]);
      }
    } catch (error) {
      if (activeRef.current === threadId) {
        setMessages((current) => current.filter((item) => item._id !== pending._id));
        setDraft(question);
        setPicked(media);
      }
      toast.showError(toApiError(error).code);
    }
    setThinkingIn(null);
  };

  const confirmClear = () => {
    dialog.confirm({
      title: t('assistant.clear'),
      message: t('assistant.clearConfirm'),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        if (!activeId) return;
        api
          .clearAssistant(activeId)
          .then(() => setMessages([]))
          .catch((error: unknown) => toast.showError(toApiError(error).code));
      },
    });
  };

  const face = persona === 'uncle' ? uncleAvatar : avatar;
  const name = persona === 'uncle' ? t('assistant.uncleTitle') : t('assistant.title');
  const suggestions =
    persona === 'uncle'
      ? [t('assistant.uncleSuggestion1'), t('assistant.uncleSuggestion2'), t('assistant.uncleSuggestion3')]
      : [t('assistant.suggestion1'), t('assistant.suggestion2'), t('assistant.suggestion3')];

  return (
    <Screen edges={['top']}>
      <View style={styles.header}>
        <IconButton label={t('assistant.topics')} onPress={() => setShowTopics(true)} size={42}>
          <MessagesSquare size={19} color={colors.white} />
        </IconButton>
        {/* Who answers: switch here, any time between questions. */}
        <View style={styles.personaSwitch} accessibilityRole="tablist">
          {(['aunty', 'uncle'] as const).map((option) => {
            const on = persona === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => choosePersona(option)}
                style={({ pressed }) => [styles.personaOption, on ? styles.personaOn : null, pressed ? styles.pressed : null]}
              >
                <Image source={option === 'uncle' ? uncleAvatar : avatar} style={styles.personaFace} />
                <MediumText fontSize={13} color={on ? colors.black : colors.white} numberOfLines={1}>
                  {option === 'uncle' ? t('assistant.uncleShort') : t('assistant.auntyShort')}
                </MediumText>
              </Pressable>
            );
          })}
        </View>
        <IconButton label={t('assistant.newTopic')} onPress={() => void newTopic()} size={42}>
          <SquarePen size={18} color={colors.white} />
        </IconButton>
      </View>

      {/* What Sabi is up to, and the topic you are in. */}
      <View style={styles.subhead}>
        <View style={[styles.statusDot, thinking ? styles.statusDotBusy : null]} />
        <RegularText fontSize={12} color={colors.gray} numberOfLines={1} style={styles.flex}>
          {thinking
            ? t(persona === 'uncle' ? 'assistant.uncleThinking' : 'assistant.thinking')
            : threads.find((thread) => thread._id === activeId)?.title || t(persona === 'uncle' ? 'assistant.uncleTagline' : 'assistant.auntyTagline')}
        </RegularText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('assistant.replyLanguage')}
          onPress={openLanguageMenu}
          hitSlop={6}
          style={({ pressed }) => [styles.languageChip, pressed ? styles.pressed : null]}
        >
          <Languages size={13} color={colors.white} />
          <MediumText fontSize={12} color={colors.white} numberOfLines={1} style={styles.languageText}>
            {replyLanguage ? languageName(replyLanguage) : t('assistant.autoShort')}
          </MediumText>
        </Pressable>
        {messages.length > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('assistant.clear')} onPress={confirmClear} hitSlop={8} style={styles.clear}>
            <Trash2 size={15} color={colors.gray} />
          </Pressable>
        ) : null}
      </View>

      <Modal visible={showTopics} transparent animationType="fade" onRequestClose={() => setShowTopics(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setShowTopics(false)} accessibilityLabel={t('common.close')} />
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <BoldText fontSize={18}>{t('assistant.topics')}</BoldText>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setShowTopics(false);
                void newTopic();
              }}
              style={({ pressed }) => [styles.sheetNew, pressed ? styles.pressed : null]}
            >
              <Plus size={15} color={colors.black} />
              <MediumText fontSize={13} color={colors.black}>
                {t('assistant.newTopic')}
              </MediumText>
            </Pressable>
          </View>
          <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListInner}>
            {threads.map((thread) => {
              const active = thread._id === activeId;
              return (
                <Pressable
                  key={thread._id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityHint={t('assistant.topicHint')}
                  onPress={() => {
                    setShowTopics(false);
                    if (!active) void openThread(thread._id);
                  }}
                  onLongPress={() => {
                    setShowTopics(false);
                    topicMenu(thread);
                  }}
                  delayLongPress={350}
                  style={({ pressed }) => [styles.sheetRow, active ? styles.sheetRowOn : null, pressed ? styles.pressed : null]}
                >
                  <MessagesSquare size={16} color={active ? colors.black : colors.gray} />
                  <MediumText fontSize={15} color={active ? colors.black : colors.white} numberOfLines={1} style={styles.flex}>
                    {thread.title || t('assistant.newTopic')}
                  </MediumText>
                  {thinkingIn === thread._id ? <View style={styles.topicDot} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        {loading ? (
          <View style={styles.shimmer} accessibilityLabel={t('common.loading')}>
            <ShimmerBubbles />
          </View>
        ) : (
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(item) => item._id}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <View style={styles.empty}>
                <SabiOrb source={face} size={92} thinking={thinking} />
                <BoldText fontSize={22} center>
                  {t(persona === 'uncle' ? 'assistant.uncleEmptyTitle' : 'assistant.emptyTitle')}
                </BoldText>
                <RegularText fontSize={14} color={colors.gray} center style={styles.emptyBody}>
                  {t('assistant.emptyBody')}
                </RegularText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/sabi-talk', params: activeId ? { threadId: activeId } : {} })}
                  style={({ pressed }) => [styles.talkCard, pressed ? styles.pressed : null]}
                >
                  <AudioLines size={18} color={colors.black} />
                  <BoldText fontSize={14} color={colors.black}>
                    {t('assistant.talkWith', { name })}
                  </BoldText>
                </Pressable>
                <View style={styles.suggestions}>
                  {suggestions.map((suggestion) => (
                    <Pressable
                      key={suggestion}
                      accessibilityRole="button"
                      onPress={() => void ask(suggestion)}
                      style={({ pressed }) => [styles.suggestion, pressed ? styles.pressed : null]}
                    >
                      <View style={styles.suggestionIcon}>
                        <Sparkles size={14} color={colors.white} />
                      </View>
                      <MediumText fontSize={14} color={colors.white} style={styles.flex}>
                        {suggestion}
                      </MediumText>
                    </Pressable>
                  ))}
                </View>
              </View>
            }
            ListFooterComponent={
              thinking ? (
                <View style={styles.reply}>
                  <SabiByline source={face} name={name} />
                  <TypingBubbles label={t(persona === 'uncle' ? 'assistant.uncleThinking' : 'assistant.thinking')} />
                </View>
              ) : undefined
            }
            renderItem={({ item }) => {
              const mine = item.role === 'user';
              const tiles = toTiles(item._id, item.attachments);
              return (
                <View style={mine ? [styles.message, styles.mineAlign] : styles.reply}>
                  {mine ? null : <SabiByline source={face} name={name} />}
                  {tiles.length > 0 ? (
                    <View style={[styles.tiles, mine ? styles.tilesMine : null]}>
                      {tiles.map((tile, index) => {
                        const attachment = item.attachments[index]!;
                        return (
                          <AttachmentTile
                            key={tile.key}
                            tile={tile}
                            size={tiles.length === 1 ? 200 : 118}
                            label={t(tile.kind === 'video' ? 'assistant.video' : 'assistant.photo')}
                            onPress={item._id.startsWith('pending-') ? undefined : () => openAttachment(attachment)}
                          />
                        );
                      })}
                    </View>
                  ) : null}
                  {item.content && mine ? (
                    <View style={[styles.bubble, styles.mine]}>
                      <MediumText fontSize={15} color={colors.white} selectable>
                        {item.content}
                      </MediumText>
                    </View>
                  ) : null}
                  {/* Sabi answers in open text across the screen, like a page, not a bubble. */}
                  {item.content && !mine ? (
                    <RegularText fontSize={16} color={colors.white} selectable style={styles.replyText}>
                      {item.content}
                    </RegularText>
                  ) : null}
                  {!mine && item.content && !item._id.startsWith('pending-') ? (
                    <View style={styles.actions}>
                      <ListenButton id={item._id} persona={persona} label={t('assistant.listen')} />
                      <CopyButton text={item.content} label={t('chat.copy')} doneLabel={t('chat.copied')} />
                    </View>
                  ) : null}
                </View>
              );
            }}
          />
        )}
        <View style={[styles.composer, { paddingBottom: keyboardVisible ? 10 : 92 }]}>
          {picked.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tray}>
              {picked.map((item, index) => (
                <AttachmentTile
                  key={`${item.uri}-${index}`}
                  tile={{
                    key: item.uri,
                    kind: item.kind,
                    preview: item.kind === 'image' ? item.uri : null,
                    durationMs: item.durationMs,
                  }}
                  size={68}
                  label={t(item.kind === 'video' ? 'assistant.video' : 'assistant.photo')}
                  removeLabel={t('assistant.removeAttachment')}
                  onRemove={() => setPicked((current) => current.filter((_, position) => position !== index))}
                />
              ))}
            </ScrollView>
          ) : null}
          <Composer
            value={draft}
            onChangeText={setDraft}
            canSendEmpty={picked.length > 0}
            onSend={() => void ask(draft)}
            placeholder={t(persona === 'uncle' ? 'assistant.unclePlaceholder' : 'assistant.placeholder')}
            sendLabel={t('common.send')}
            busy={thinking}
            idleAction={
              picked.length === 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('assistant.talk')}
                  onPress={() => router.push({ pathname: '/sabi-talk', params: activeId ? { threadId: activeId } : {} })}
                  style={({ pressed }) => [styles.talk, pressed ? styles.pressed : null]}
                >
                  <AudioLines size={22} color={colors.black} />
                </Pressable>
              ) : undefined
            }
            left={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('assistant.attach')}
                onPress={chooseMedia}
                hitSlop={8}
                style={styles.attach}
              >
                <Paperclip size={20} color={colors.gray} />
              </Pressable>
            }
          />
        </View>
      </KeyboardAvoidingView>
      <LanguageSheet
        visible={choosingLanguage}
        title={t('assistant.replyLanguage')}
        selected={replyLanguage}
        onChoose={(code) => chooseReplyLanguage(code)}
        onClose={() => setChoosingLanguage(false)}
      />
      <ImageViewer url={viewing} onClose={() => setViewing(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 10, paddingBottom: 6 },
  subhead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#25C26E' },
  statusDotBusy: { backgroundColor: colors.pureWhite },
  clear: { padding: 4 },
  talk: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  talkCard: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: colors.pureWhite, marginTop: 6 },
  sheetBackdrop: { flex: 1, backgroundColor: '#000000AA' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '70%', backgroundColor: '#141414', borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: 18, paddingBottom: 34, paddingHorizontal: 16, gap: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetNew: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.pureWhite },
  sheetList: { flexGrow: 0 },
  sheetListInner: { gap: 6 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 50, paddingHorizontal: 14, borderRadius: radius.lg, backgroundColor: colors.card },
  sheetRowOn: { backgroundColor: colors.pureWhite },
  identityText: { flexShrink: 1, minWidth: 0 },
  personaMark: { position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.black },
  personaMarkUncle: { backgroundColor: colors.black, borderColor: colors.pureWhite },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 14,
    flexShrink: 1,
    minWidth: 0,
  },
  headerOrb: { marginVertical: -6, marginLeft: -6 },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bylineAvatar: { width: 24, height: 24, borderRadius: 12 },
  aiBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, height: 18, borderRadius: 9, backgroundColor: colors.pureWhite },
  reply: { alignSelf: 'stretch', gap: 8, paddingVertical: 4 },
  replyText: { lineHeight: 24 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  action: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  personaSwitch: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: radius.pill, backgroundColor: colors.card, flexShrink: 1 },
  personaOption: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: 3, paddingRight: 12, borderRadius: 18, flexShrink: 1 },
  personaOn: { backgroundColor: colors.pureWhite },
  personaFace: { width: 30, height: 30, borderRadius: 15 },
  emptyBody: { maxWidth: 320 },
  suggestionIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.cardStrong, alignItems: 'center', justifyContent: 'center' },
  shimmer: { flex: 1 },
  listenRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, maxWidth: 300 },
  seek: { flex: 1, height: 24, justifyContent: 'center' },
  seekTrack: { height: 4, borderRadius: 2, backgroundColor: colors.cardStrong, overflow: 'hidden' },
  seekFill: { height: 4, backgroundColor: colors.pureWhite },
  seekThumb: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: colors.pureWhite },
  seekTime: { minWidth: 70 },
  listen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { flexGrow: 1, paddingVertical: 12, gap: 18 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 12 },
  emptyAvatar: { width: 84, height: 84, borderRadius: 42, marginBottom: 6 },
  suggestions: { alignSelf: 'stretch', gap: 8, marginTop: 14 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  topicsBar: { flexGrow: 0, marginHorizontal: -16 },
  topics: { gap: 8, paddingHorizontal: 16, paddingBottom: 6, alignItems: 'center' },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 180,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  topicActive: { backgroundColor: colors.white },
  topicDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  topicAdd: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 150,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  languageText: { flexShrink: 1 },
  pressed: { opacity: 0.8 },
  message: { maxWidth: '82%', gap: 6 },
  mineAlign: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  theirsAlign: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, maxWidth: 242 },
  tilesMine: { justifyContent: 'flex-end' },
  bubble: { borderRadius: radius.xl, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 11 },
  mine: { backgroundColor: colors.cardStrong },
  composer: { paddingTop: 8, gap: 8 },
  tray: { gap: 8, paddingHorizontal: 2 },
  attach: { paddingRight: 10, paddingBottom: 15 },
});

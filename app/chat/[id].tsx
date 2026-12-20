import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams } from "expo-router";
import { onScreenshot } from "@/services/screenCapture";
import { CaptureNoticeRow } from "@/components/chat/CaptureNoticeRow";
import { playSound, rememberReactions } from "@/services/sounds";
import { useRouter } from "@/hooks/useRouter";
import {
  Camera,
  Contact,
  UserX,
  Mic,
  Check,
  Eye,
  Film,
  Megaphone,
  Phone,
  Video,
  ChevronDown,
  ChevronUp,
  EllipsisVertical,
  ImagePlus,
  Images,
  Globe,
  Languages,
  MessageCircleHeart,
  Search,
  SlidersHorizontal,
  UserRound,
  X,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Platform,
  View,
  type LayoutChangeEvent,
  Switch,
} from "react-native";

import { LanguageSheet } from "@/components/LanguagePicker";
import { Composer } from "@/components/chat/Composer";
import {
  FloatingMenu,
  floatingMenuDiameter,
  type FloatingAction,
} from "@/components/chat/FloatingMenu";
import { ForwardSheet, type ForwardTarget } from "@/components/chat/ForwardSheet";
import { MediaViewer, type ViewerMedia } from "@/components/chat/ImageViewer";
import {
  MessageActions,
  type MessageAction,
} from "@/components/chat/MessageActions";
import { CallLogRow } from "@/components/chat/CallLogRow";
import { MessageBubble } from "@/components/chat/MessageBubble";
import {
  ShareMenu,
  hasShareTrigger,
  withoutShareTrigger,
} from "@/components/chat/ShareMenu";
import { RecordingBar } from "@/components/chat/RecordingBar";
import { LinkActionsSheet } from "@/components/browser/LinkActionsSheet";
import {
  Avatar,
  BackTriangle,
  BoldText,
  ConnectionBanner,
  EmptyState,
  IconButton,
  MediumText,
  ProgressBar,
  RegularText,
  Screen,
  SearchField,
  Sheet,
  ShimmerBubbles,
} from "@/components/ui";
import { useGroup } from "@/hooks/useGroup";
import { useLanguageName } from "@/hooks/useLanguageName";
import type { LocalErrorCode } from "@/i18n";
import { usePickImage } from "@/hooks/usePickImage";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { useCall } from "@/providers/CallProvider";
import { useGroupCall } from "@/providers/GroupCallProvider";
import { ayoOnline } from "@/games/ayo/online";
import { setActiveConversation } from "@/providers/SocketProvider";
import { useDialog } from "@/providers/DialogProvider";
import { useToast } from "@/providers/ToastProvider";
import { api, toApiError } from "@/services/api";
import { stopPlayback, togglePlayback } from "@/services/audioPlayback";
import { getSocket, withAck } from "@/services/socket";
import { localFile } from "@/services/uploads";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  conversationRead,
  openConversation,
} from "@/store/slices/conversationsSlice";
import {
  fetchMessages,
  messageLanguageChosen,
  messageReceived,
  messagesHydrated,
  retryMessage,
  sendMessage,
} from "@/store/slices/messagesSlice";
import { loadCachedMessages, saveCachedMessages } from "@/services/messageCache";
import { setTranslationOn } from "@/store/slices/preferencesSlice";
import { updateProfile } from "@/store/slices/userSlice";
import { colors, radius } from "@/theme";
import {
  GROUP_CALL_MAX,
  type CallType,
  type Conversation,
  type GroupCallSession,
  type Message,
  type ContactCard,
} from "@/types/shared";
import { messagePreview, peerIdOf } from "@/utils/messages";
import { openLink } from "@/services/openLink";
import { formatDay, formatLastSeen, isSameDay } from "@/utils/time";
import {
  ReportSheet,
  type ReportTarget,
} from "@/components/moderation/ReportSheet";
import { unblockUser, useBlocked } from "@/hooks/useModeration";

const background = require("../../assets/images/chatimage.png");
const NO_MESSAGES: Message[] = [];
const AUTO_TRANSLATE_WINDOW = 30;
/** Messages already sent for automatic translation this session, so reopening a chat never asks twice. */
const autoRequested = new Set<string>();
const TYPING_IDLE_MS = 2500;

function sourceText(message: Message): string {
  if (message.type === "voice")
    return message.transcription?.status === "done"
      ? message.transcription.text
      : "";
  return message.text;
}

/** The read-aloud audio of a translation in the chosen Sabi's voice, if it was made already. */
function voiceUrlOf(message: Message, language: string, voice: "aunty" | "uncle"): string | undefined {
  return message.translations[language]?.voices?.[voice];
}

/** A sheet takes 200 ms to slide away; the next one opens after that. */
const SHEET_SWAP_MS = 260;

export default function ChatScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dialog = useDialog();
  const dispatch = useAppDispatch();
  const pickImage = usePickImage();
  const languageName = useLanguageName();
  const recorder = useVoiceRecorder();
  const { startCall } = useCall();

  const params = useLocalSearchParams<{ id: string }>();
  const messagesArrayID = typeof params.id === "string" ? params.id : "";
  // While I hold the mic, the other side sees "recording a voice note…" (like "typing…").
  useEffect(() => {
    if (!recorder.recording) return undefined;
    const socket = getSocket();
    socket.emit("typing", { groupId: messagesArrayID, isTyping: true, activity: "recording" });
    return () => {
      socket.emit("typing", { groupId: messagesArrayID, isTyping: false, activity: "recording" });
    };
  }, [messagesArrayID, recorder.recording]);
  // The app blocks the picture itself; if someone still tries, the others in this chat are told.
  useEffect(() => {
    if (!messagesArrayID) return;
    return onScreenshot(() => {
      getSocket().emit("captureAttempt", { groupId: messagesArrayID, kind: "screenshot" });
    });
  }, [messagesArrayID]);

  const user = useAppSelector((state) => state.user.user);
  const userId = user?._id ?? "";
  const conversation = useAppSelector((state) =>
    state.conversations.items.find(
      (item) => item.messagesArrayID === messagesArrayID,
    ),
  );
  const messages =
    useAppSelector((state) => state.messages.byConversation[messagesArrayID]) ??
    NO_MESSAGES;
  const outbox = useAppSelector((state) => state.messages.outbox);
  const overrides = useAppSelector((state) => state.messages.languageOverrides);
  const loading = useAppSelector(
    (state) => state.messages.loading[messagesArrayID] === true,
  );
  const loadingOlder = useAppSelector(
    (state) => state.messages.loadingOlder[messagesArrayID] === true,
  );
  const hasMore = useAppSelector(
    (state) => state.messages.hasMore[messagesArrayID] === true,
  );
  const peerTyping = useAppSelector(
    (state) => state.conversations.typing[messagesArrayID] === true,
  );
  const peerRecording = useAppSelector(
    (state) => state.conversations.recording[messagesArrayID] === true,
  );
  const translationOn = useAppSelector(
    (state) => state.preferences.translationOn,
  );
  const floatingSize = useAppSelector(
    (state) => state.preferences.floatingButtonSize,
  );
  const showFloating = useAppSelector(
    (state) => state.preferences.showFloatingButton,
  );

  const peer = conversation?.peer ?? null;
  /** Their account is gone: the chat can be read, not written to or called. */
  const peerDeleted = !messagesArrayID.startsWith("g") && Boolean(peer?.deleted);
  // Groups: ids start with "g".
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const { isBlocked } = useBlocked();
  const isGroup = messagesArrayID.startsWith("g");
  const groupMeta = conversation?.group ?? null;
  const { group } = useGroup(isGroup ? messagesArrayID.slice(1) : null);
  // Everyone I can send coins to in this group.
  const groupPeers = useMemo(
    () =>
      (group?.members ?? [])
        .map((member) => member.user)
        .filter((peer) => peer._id !== user?._id),
    [group, user?._id],
  );
  const memberNames = useMemo(
    () =>
      new Map(
        (group?.members ?? []).map((member) => [
          member.user._id,
          member.user.name,
        ]),
      ),
    [group],
  );
  // There is one kind of group now (no teams inside groups), so nothing to also post to.
  const canAnnounce = false;
  const [alsoToParent, setAlsoToParent] = useState(false);
  // Group calls: who to ring, and a call already running here that I can join.
  const groupCalls = useGroupCall();
  const [callPick, setCallPick] = useState<{
    type: CallType;
    ids: Set<string>;
  } | null>(null);
  const [fetchedCall, setFetchedCall] = useState<
    GroupCallSession | null | undefined
  >(undefined);
  useEffect(() => {
    if (!isGroup) return;
    withAck<GroupCallSession | null>((ack) =>
      getSocket().emit("gcall:current", { groupId: messagesArrayID }, ack),
    )
      .then(setFetchedCall)
      .catch(() => setFetchedCall(null));
  }, [isGroup, messagesArrayID]);
  // Live updates win over the first look; a call I am in shows on its own screen instead.
  const runningCall =
    messagesArrayID in groupCalls.running
      ? (groupCalls.running[messagesArrayID] ?? null)
      : (fetchedCall ?? null);
  const inThisCall =
    groupCalls.groupCall !== null &&
    groupCalls.groupCall.phase !== "ended" &&
    groupCalls.groupCall.session.messagesArrayID === messagesArrayID;
  const targetLanguage = user?.translationLanguage ?? "pcm";
  const [choosingChatLanguage, setChoosingChatLanguage] = useState(false);
  const readAloudVoice = user?.readAloudVoice === "uncle" ? "uncle" : "aunty";

  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [selected, setSelected] = useState<Message | null>(null);
  const [forwarding, setForwarding] = useState<Message | null>(null);
  const [choosingLanguage, setChoosingLanguage] = useState<Message | null>(
    null,
  );
  const [viewer, setViewer] = useState<ViewerMedia | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [viewOnce, setViewOnce] = useState(false);
  const [translating, setTranslating] = useState<Record<string, boolean>>({});
  const [preparingAudio, setPreparingAudio] = useState<string | null>(null);
  const [sendingVoice, setSendingVoice] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [area, setArea] = useState({ width: 0, height: 0 });

  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** False until the saved copy is read, so an empty first render never overwrites it. */
  const cacheReady = useRef(false);
  const typingSent = useRef(false);

  // ── Conversation lifecycle ──────────────────────────────────────────────
  useEffect(() => {
    if (!messagesArrayID || !userId) return undefined;
    const socket = getSocket();
    setActiveConversation(messagesArrayID);
    socket.emit("joinGroup", { groupId: messagesArrayID });
    socket.emit("markRead", { groupId: messagesArrayID });
    dispatch(conversationRead(messagesArrayID));
    // Show what is saved on the phone at once, already translated; the server copy then refreshes it.
    cacheReady.current = false;
    void loadCachedMessages(userId, messagesArrayID).then((cached) => {
      if (cached) dispatch(messagesHydrated({ messagesArrayID, ...cached }));
      cacheReady.current = true;
      void dispatch(fetchMessages({ messagesArrayID }));
    });
    return () => {
      setActiveConversation(null);
      if (typingSent.current)
        socket.emit("typing", { groupId: messagesArrayID, isTyping: false });
      if (typingTimer.current) clearTimeout(typingTimer.current);
      socket.emit("leaveGroup", { groupId: messagesArrayID });
      stopPlayback();
    };
  }, [dispatch, messagesArrayID, userId]);

  useEffect(() => {
    if (conversation || !userId) return;
    const peerId = peerIdOf(messagesArrayID, userId);
    if (peerId) void dispatch(openConversation({ userId: peerId }));
  }, [conversation, dispatch, messagesArrayID, userId]);

  // Keep the newest messages (and their translations) on the phone, a moment after they settle.
  useEffect(() => {
    if (!userId || !messagesArrayID || !cacheReady.current) return undefined;
    const timer = setTimeout(() => void saveCachedMessages(userId, messagesArrayID, messages, overrides), 800);
    return () => clearTimeout(timer);
  }, [messages, messagesArrayID, overrides, userId]);

  // ── Translation ─────────────────────────────────────────────────────────
  const requestTranslation = useCallback(
    async (
      message: Message,
      silent: boolean,
      language: string = targetLanguage,
      spinner: boolean = !silent,
    ) => {
      // Only translations the person asks for show a spinner; automatic ones fill in quietly.
      if (spinner) setTranslating((current) => ({ ...current, [message.messageId]: true }));
      try {
        const updated = await withAck<Message>(
          (ack) =>
            getSocket().emit(
              "translateMessage",
              { messageId: message.messageId, targetLanguage: language },
              ack,
            ),
          60_000,
        );
        dispatch(messageReceived(updated));
      } catch (error) {
        if (!silent) toast.showError(toApiError(error).code);
      }
      setTranslating((current) => {
        const next = { ...current };
        delete next[message.messageId];
        return next;
      });
    },
    [dispatch, targetLanguage, toast],
  );

  // The language this chat opened with; a change made here is the person's choice, so it shows progress.
  const openedLanguage = useRef(targetLanguage);
  const openedTranslationOn = useRef(translationOn);
  useEffect(() => {
    if (!translationOn || !userId) return;
    const chosenNow = targetLanguage !== openedLanguage.current || !openedTranslationOn.current;
    for (const message of messages.slice(-AUTO_TRANSLATE_WINDOW)) {
      const key = `${message.messageId}:${targetLanguage}`;
      if (
        message.senderId === userId ||
        message.status === "pending" ||
        message.translations[targetLanguage] ||
        message.deleteTrue ||
        message.callLog ||
        message.captureNotice ||
        message.credits ||
        message.profileCard ||
        message.gameInvite ||
        !sourceText(message).trim() ||
        autoRequested.has(key)
      ) {
        continue;
      }
      autoRequested.add(key);
      void requestTranslation(message, true, targetLanguage, chosenNow);
    }
  }, [messages, requestTranslation, targetLanguage, translationOn, userId]);

  /** Translates one message into a language other than the default. */
  const chooseLanguage = (language: string) => {
    const message = choosingLanguage;
    setChoosingLanguage(null);
    if (!message) return;
    dispatch(messageLanguageChosen({ messageId: message.messageId, language }));
    if (!message.translations[language])
      void requestTranslation(message, false, language);
  };

  /** Switches the whole chat to another language: translation turns on and every message follows. */
  const chooseChatLanguage = async (code: string) => {
    setChoosingChatLanguage(false);
    if (code === targetLanguage && translationOn) return;
    const result = await dispatch(updateProfile({ translationLanguage: code }));
    if (updateProfile.rejected.match(result)) {
      toast.showError(result.payload ?? "UNKNOWN");
      return;
    }
    if (!translationOn) dispatch(setTranslationOn(true));
    toast.show(t("chat.translationOn", { language: languageName(code) }));
  };

  const toggleTranslation = () => {
    const next = !translationOn;
    dispatch(setTranslationOn(next));
    toast.show(
      next
        ? t("chat.translationOn", { language: languageName(targetLanguage) })
        : t("chat.translationOff"),
      next ? "success" : "info",
    );
  };

  // ── Speech ──────────────────────────────────────────────────────────────
  const speak = useCallback(
    async (message: Message) => {
      const key = `${message.messageId}:speech`;
      const language = overrides[message.messageId] ?? targetLanguage;
      const ready = voiceUrlOf(message, language, readAloudVoice);
      if (ready) {
        await togglePlayback(key, ready);
        return;
      }
      setPreparingAudio(message.messageId);
      try {
        const updated = await api.speakMessage(message.messageId, language);
        dispatch(messageReceived(updated));
        const url = voiceUrlOf(updated, language, readAloudVoice);
        if (url) await togglePlayback(key, url);
      } catch (error) {
        toast.showError(toApiError(error).code);
      }
      setPreparingAudio(null);
    },
    [dispatch, overrides, readAloudVoice, targetLanguage, toast],
  );

  // ── Sending ─────────────────────────────────────────────────────────────
  const stopTyping = useCallback(() => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = null;
    if (typingSent.current) {
      typingSent.current = false;
      getSocket().emit("typing", { groupId: messagesArrayID, isTyping: false });
    }
  }, [messagesArrayID]);

  const onChangeDraft = (value: string) => {
    setDraft(value);
    if (!value.trim()) {
      stopTyping();
      return;
    }
    if (!typingSent.current) {
      typingSent.current = true;
      getSocket().emit("typing", { groupId: messagesArrayID, isTyping: true });
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  };

  const receiverId = peer?._id ?? peerIdOf(messagesArrayID, userId) ?? "";

  /** Sends in the background; a failure leaves the bubble marked for retry and says why. */
  const deliver = (action: ReturnType<typeof sendMessage>) =>
    dispatch(action)
      .unwrap()
      .then(() => true)
      .catch((code: LocalErrorCode) => {
        // Offline: the message waits, marked "sending", and goes out by itself once back online.
        if (code === "NETWORK") toast.show(t("chat.queuedOffline"), "warning");
        else toast.showError(code);
        return false;
      });

  const submit = async () => {
    const text = draft.trim();
    if (!text || !receiverId) return;
    stopTyping();
    if (editing) {
      setSavingEdit(true);
      try {
        const updated = await withAck<Message>((ack) =>
          getSocket().emit(
            "editMessage",
            { messageId: editing.messageId, message: text },
            ack,
          ),
        );
        dispatch(messageReceived(updated));
        setEditing(null);
        setDraft("");
      } catch (error) {
        toast.showError(toApiError(error).code);
      }
      setSavingEdit(false);
      return;
    }
    setDraft("");
    const reply = replyTo;
    setReplyTo(null);
    void deliver(
      sendMessage({
        messagesArrayID,
        senderId: userId,
        receiverId,
        alsoToParent: canAnnounce && alsoToParent,
        type: "text",
        text,
        ...(reply
          ? {
              repliedMessageId: reply.messageId,
              repliedMessage: messagePreview(reply),
            }
          : {}),
      }),
    );
  };

  const sendPhoto = async (
    source: "camera" | "library",
    video = false,
    once = false,
  ) => {
    if (!receiverId) return;
    const picked = await pickImage({ source, video });
    if (!picked) return;
    void deliver(
      sendMessage({
        messagesArrayID,
        senderId: userId,
        receiverId,
        alsoToParent: canAnnounce && alsoToParent && !once,
        type: picked.isVideo ? "video" : "image",
        file: picked.file,
        width: picked.width,
        height: picked.height,
        ...(picked.durationMs ? { durationMs: picked.durationMs } : {}),
        ...(once ? { viewOnce: true } : {}),
      }),
    );
  };

  const choosePhoto = () => setAttachOpen(true);

  const openViewOnce = useCallback(
    (message: Message) => {
      withAck<{ url: string; mimeType: string }>((ack) =>
        getSocket().emit(
          "openViewOnce",
          {
            messagesArrayID: message.messagesArrayID,
            messageId: message.messageId,
          },
          ack,
        ),
      )
        .then(({ url }) =>
          setViewer({
            url,
            kind: message.type === "video" ? "video" : "image",
            once: true,
          }),
        )
        .catch((error: unknown) => {
          const code = toApiError(error).code;
          toast.show(
            code === "ALREADY_OPENED"
              ? t("chat.viewOnceUsed")
              : toApiError(error).message,
            "error",
          );
        });
    },
    [t, toast],
  );
  const openProProfile = useCallback(
    (id: string) =>
      router.push({ pathname: "/pro-profile/[id]", params: { id } }),
    [router],
  );
  const openUrl = useCallback((url: string) => openLink(router, url), [router]);
  // Long press on a link: open here or in the phone's browser, copy or share.
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const openImage = useCallback(
    (url: string) => setViewer({ url, kind: "image" }),
    [],
  );
  const openVideo = useCallback(
    (url: string) => setViewer({ url, kind: "video" }),
    [],
  );

  const startRecording = async () => {
    const result = await recorder.start();
    if (result === "denied") toast.show(t("errors.micPermission"), "error");
    else if (result === "failed") toast.showError("UNKNOWN");
  };

  const sendRecording = async () => {
    if (!receiverId || sendingVoice) return;
    setSendingVoice(true);
    // A recorder that fails to stop counts as nothing recorded.
    const note = await recorder.finish().catch(() => null);
    setSendingVoice(false);
    if (!note) {
      toast.show(t("chat.tooShort"), "warning");
      return;
    }
    {
      void deliver(
        sendMessage({
          messagesArrayID,
          senderId: userId,
          receiverId,
          alsoToParent: canAnnounce && alsoToParent,
          type: "voice",
          file: localFile(note.uri, "audio/mp4", "audio/mp4"),
          durationMs: note.durationMs,
          waveform: note.waveform,
        }),
      );
    }
  };

  // ── Message actions ─────────────────────────────────────────────────────
  const react = async (reaction: string | null) => {
    const message = selected;
    setSelected(null);
    if (!message) return;
    try {
      const updated = await withAck<Message>((ack) =>
        getSocket().emit(
          "reactToMessage",
          { messageId: message.messageId, reaction },
          ack,
        ),
      );
      rememberReactions(updated);
      if (reaction) playSound("reactionSend");
      dispatch(messageReceived(updated));
    } catch (error) {
      toast.showError(toApiError(error).code);
    }
  };

  const confirmDelete = (message: Message) => {
    dialog.confirm({
      title: t("chat.delete"),
      message: t("chat.deleteConfirm"),
      confirmLabel: t("common.delete"),
      onConfirm: () => {
        withAck<undefined>((ack) =>
          getSocket().emit(
            "deleteMessage",
            { messageId: message.messageId },
            ack,
          ),
        ).catch((error: unknown) => toast.showError(toApiError(error).code));
      },
    });
  };

  const onAction = (action: MessageAction) => {
    const message = selected;
    setSelected(null);
    if (!message) return;
    switch (action) {
      case "reply":
        setEditing(null);
        setReplyTo(message);
        break;
      case "edit":
        setReplyTo(null);
        setEditing(message);
        setDraft(message.text);
        break;
      case "copy":
        void Clipboard.setStringAsync(sourceText(message) || message.text).then(
          () => toast.show(t("chat.copied"), "success"),
        );
        break;
      case "translate":
        setChoosingLanguage(message);
        break;
      case "hear":
        void speak(message);
        break;
      // These open another sheet: wait for the menu to finish closing, as iOS cannot show
      // a new modal while the last one is still going away.
      case "forward":
        setTimeout(() => setForwarding(message), SHEET_SWAP_MS);
        break;
      case "report":
        setTimeout(() => setReporting({ messageId: message.messageId, name: "" }), SHEET_SWAP_MS);
        break;
      case "delete":
        setTimeout(() => confirmDelete(message), SHEET_SWAP_MS);
        break;
    }
  };

  /** A shared contact: open a chat with them, or invite them to ChatWazobia. */
  const openContact = useCallback(
    (card: ContactCard) => {
      if (!card.userId) {
        void Share.share({ message: t("chats.inviteMessage") }, { dialogTitle: card.name });
        return;
      }
      if (card.userId === userId) return;
      void dispatch(openConversation({ userId: card.userId })).then((result) => {
        if (openConversation.fulfilled.match(result)) router.push({ pathname: "/chat/[id]", params: { id: result.payload.messagesArrayID } });
        else toast.showError(result.payload);
      });
    },
    [dispatch, router, t, toast, userId],
  );

  /** Puts my deleted message's words back in the composer, to fix and send again. */
  const recall = useCallback(
    (message: Message) => {
      void withAck<{ text: string }>((ack) => getSocket().emit("recallMessage", { messageId: message.messageId }, ack))
        .then(({ text }) => {
          setEditing(null);
          setReplyTo(null);
          setDraft(text);
          toast.show(t("chat.recalled"), "info");
        })
        .catch((error: unknown) => toast.showError(toApiError(error).code));
    },
    [t, toast],
  );

  const forwardTo = (targets: ForwardTarget[]) => {
    const message = forwarding;
    setForwarding(null);
    if (!message || targets.length === 0) return;
    const toChat = async (target: ForwardTarget): Promise<Conversation | null> => {
      if (target.kind === "chat") return target.conversation;
      // Someone from my contacts with no chat yet: open one first.
      const opened = await dispatch(openConversation({ userId: target.userId }));
      if (openConversation.fulfilled.match(opened)) return opened.payload;
      toast.showError(opened.payload);
      return null;
    };
    void Promise.all(
      targets.map(async (target) => {
        const chat = await toChat(target);
        if (!chat) return false;
        return deliver(
          sendMessage({
            messagesArrayID: chat.messagesArrayID,
            senderId: userId,
            receiverId: chat.peer._id,
            type: message.type,
            text: message.text,
            forward: message,
          }),
        );
      }),
    ).then((results) => {
      const sent = results.filter(Boolean).length;
      if (sent) toast.show(t("chat.forwardedTo", { count: sent }), "success");
    });
  };

  const openGame = useCallback(
    (message: Message) => {
      const invite = message.gameInvite;
      if (!invite) return;
      const opening =
        message.senderId === userId
          ? ayoOnline.refresh()
          : ayoOnline.join(invite.code);
      opening
        .then((match) => {
          if (match)
            router.push({
              pathname: "/games/ayo/play",
              params: { mode: "online" },
            });
          else toast.show(t("games.inviteClosed"), "error");
        })
        .catch((error: unknown) => {
          const code = toApiError(error).code;
          toast.show(
            code === "GAME_NOT_FOUND" || code === "GAME_FULL"
              ? t("games.inviteClosed")
              : toApiError(error).message,
            "error",
          );
        });
    },
    [router, t, toast, userId],
  );

  const onFloatingAction = (action: FloatingAction) => {
    if (action === "camera") {
      void sendPhoto("camera");
      return;
    }
    if (action === "speaker") {
      // The speaker petal starts a voice note straight away.
      if (!recorder.recording) void startRecording();
      return;
    }
    if (isGroup) {
      const others = (group?.members ?? [])
        .filter((member) => member.user._id !== userId)
        .map((member) => member.user._id);
      // Everyone is ticked to start with, up to the most a call can hold.
      setCallPick({
        type: action === "videoCall" ? "video" : "audio",
        ids: new Set(others.slice(0, GROUP_CALL_MAX - 1)),
      });
      return;
    }
    if (peer) void startCall(peer, action === "videoCall" ? "video" : "audio");
  };

  // ── Rendering ───────────────────────────────────────────────────────────
  // Read receipts off works both ways: I don't see when others read mine either.
  const receiptsOn = user?.readReceipts !== false;
  const data = useMemo(
    () =>
      [...messages]
        .reverse()
        .map((message) =>
          !receiptsOn && message.status === "read"
            ? { ...message, status: "delivered" as const }
            : message,
        ),
    [messages, receiptsOn],
  );

  // ── Search in this conversation ─────────────────────────────────────────
  const listRef = useRef<FlatList<Message>>(null);
  const [searching, setSearching] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [matchAt, setMatchAt] = useState(0);
  /** Rows (newest first) whose text, transcript or caption contains the query, ignoring case and accents. */
  const matches = useMemo(() => {
    const fold = (text: string) =>
      text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();
    const needle = fold(query.trim());
    if (!needle) return [] as number[];
    const rows: number[] = [];
    data.forEach((message, row) => {
      if (message.deleteTrue) return;
      if (
        fold(`${sourceText(message)} ${messagePreview(message)}`).includes(
          needle,
        )
      )
        rows.push(row);
    });
    return rows;
  }, [data, query]);
  const currentMatch = matches.length
    ? matches[Math.min(matchAt, matches.length - 1)]!
    : null;
  useEffect(() => setMatchAt(0), [query]);
  useEffect(() => {
    if (currentMatch === null) return;
    listRef.current?.scrollToIndex({
      index: currentMatch,
      animated: true,
      viewPosition: 0.5,
    });
  }, [currentMatch]);
  const closeSearch = () => {
    setSearching(false);
    setQuery("");
  };
  const lastMineId = useMemo(
    () =>
      [...messages].reverse().find((message) => message.senderId === userId)
        ?.messageId ?? null,
    [messages, userId],
  );
  const myReaction =
    selected?.reactions.find((reaction) => reaction.reactorId === userId)
      ?.reaction ?? null;

  const retry = useCallback(
    (message: Message) =>
      void dispatch(retryMessage(message.messageId))
        .unwrap()
        .catch((code: LocalErrorCode) => toast.showError(code)),
    [dispatch, toast],
  );

  const renderItem = ({ item, index }: { item: Message; index: number }) => {
    const older = data[index + 1];
    const startsDay = !older || !isSameDay(older.timestamp, item.timestamp);
    const mine = item.senderId === userId;
    // A per-message choice wins; otherwise incoming messages use the default language.
    const language =
      overrides[item.messageId] ??
      (translationOn && !mine ? targetLanguage : null);
    const highlighted = searching && currentMatch === index;
    // In a group, name the sender above the first of their messages in a row.
    const showSender =
      isGroup &&
      !mine &&
      (startsDay ||
        !older ||
        older.senderId !== item.senderId ||
        item.fromTeam);
    return (
      <View style={highlighted ? styles.matchRow : null}>
        {startsDay ? (
          <View style={styles.day}>
            <MediumText fontSize={12} color={colors.gray}>
              {formatDay(item.timestamp)}
            </MediumText>
          </View>
        ) : null}
        {showSender ? (
          <MediumText
            fontSize={12}
            color={colors.gray}
            style={styles.sender}
            numberOfLines={1}
          >
            {memberNames.get(item.senderId) ?? t("groups.formerMember")}
            {item.fromTeam
              ? ` · ${t("groups.fromTeam", { name: item.fromTeam.name })}`
              : ""}
          </MediumText>
        ) : null}
        {mine && item.fromTeam ? (
          <MediumText
            fontSize={12}
            color={colors.gray}
            style={styles.senderMine}
            numberOfLines={1}
          >
            {t("groups.fromTeam", { name: item.fromTeam.name })}
          </MediumText>
        ) : null}
        {item.captureNotice && !item.deleteTrue ? (
          <CaptureNoticeRow
            kind={item.captureNotice.kind}
            mine={mine}
            name={isGroup ? (memberNames.get(item.senderId) ?? t("groups.formerMember")) : (peer?.name ?? "")}
            timestamp={item.timestamp}
          />
        ) : item.callLog && !item.deleteTrue ? (
          <CallLogRow
            log={item.callLog}
            mine={mine}
            timestamp={item.timestamp}
            onCallBack={peer ? (type) => void startCall(peer, type) : undefined}
          />
        ) : (
          <MessageBubble
            message={item}
            mine={mine}
            failed={outbox[item.messageId]?.failed === true}
            translationLanguage={language}
            translationLabel={language ? languageName(language) : t("chat.translate")}
            translating={translating[item.messageId] === true}
            preparingAudio={preparingAudio === item.messageId}
            showStatusLabel={item.messageId === lastMineId}
            onLongPress={setSelected}
            onRetry={retry}
            onSpeak={speak}
            onChangeLanguage={setChoosingLanguage}
            onOpenImage={openImage}
            onOpenVideo={openVideo}
            onOpenViewOnce={openViewOnce}
            onOpenLink={openUrl}
            onLinkActions={setLinkFor}
            onRecall={recall}
            onOpenContact={openContact}
            onOpenProfile={openProProfile}
            onOpenGame={openGame}
          />
        )}
      </View>
    );
  };

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea({ width, height });
  };

  // Blocked either way: no calling from here (the server refuses it too).
  const blockedPeer = !isGroup && Boolean(receiverId) && isBlocked(receiverId);
  const subtitle = peerDeleted
    ? t("chat.accountDeleted")
    : peerRecording
    ? t("chat.recordingVoice")
    : peerTyping
    ? t("chat.typing")
    : isGroup
      ? t("groups.members", { count: groupMeta?.memberCount ?? group?.memberCount ?? 0 })
      : peer?.online
        ? t("common.online")
        : peer
          ? formatLastSeen(peer.lastSeen)
          : "";

  const floatingLabels = {
    voiceCall: t("chat.voiceCall"),
    videoCall: t("chat.videoCall"),
    speaker: t("chat.recordHint"),
    camera: t("chat.sendPhoto"),
    open: t("chat.openMenu"),
    close: t("chat.closeMenu"),
  };

  const openProfile = () => {
    if (isGroup) {
      router.push({
        pathname: "/groups/[id]",
        params: { id: messagesArrayID.slice(1) },
      });
      return;
    }
    const id = peer?._id ?? peerIdOf(messagesArrayID, userId);
    if (id) router.push({ pathname: "/user/[id]", params: { id } });
  };

  const banner = editing ?? replyTo;

  return (
    <Screen
      background={background}
      backgroundColor={colors.chatBackground}
      statusBar="dark"
      padded={false}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          hitSlop={12}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/chats")
          }
          style={styles.back}
        >
          <BackTriangle color={colors.black} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("profile.view", { name: peer?.name ?? "" })}
          onPress={openProfile}
          style={({ pressed }) => [
            styles.identity,
            { opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Avatar
            uri={peer?.profilePictureUrl}
            name={peer?.name ?? ""}
            size={42}
            online={peer?.online}
          />
          <View style={styles.titles}>
            <BoldText fontSize={17} color={colors.black} numberOfLines={2}>
              {peer?.name ?? ""}
            </BoldText>
            {subtitle ? (
              <RegularText
                fontSize={12}
                color={peerTyping ? colors.accentOnLight : colors.gray}
                numberOfLines={1}
              >
                {subtitle}
              </RegularText>
            ) : null}
          </View>
        </Pressable>
        {/* With the floating button turned off, its call actions sit in the header instead. */}
        {!showFloating && !peerDeleted && !blockedPeer ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("chat.voiceCall")}
              hitSlop={6}
              onPress={() => onFloatingAction("voiceCall")}
              style={styles.headerButton}
            >
              <Phone size={19} color={colors.gray} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("chat.videoCall")}
              hitSlop={6}
              onPress={() => onFloatingAction("videoCall")}
              style={styles.headerButton}
            >
              <Video size={20} color={colors.gray} />
            </Pressable>
          </>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("chat.moreOptions")}
          hitSlop={8}
          onPress={() => setMenuOpen(true)}
          style={[
            styles.headerButton,
            searching || translationOn ? styles.headerButtonActive : null,
          ]}
        >
          <EllipsisVertical
            size={20}
            color={searching || translationOn ? colors.white : colors.gray}
          />
        </Pressable>
      </View>

      {searching ? (
        <View style={styles.searchBar}>
          <View style={styles.flex}>
            <SearchField
              light
              value={query}
              onChangeText={setQuery}
              placeholder={t("chat.searchPlaceholder")}
              clearLabel={t("chats.clearSearch")}
            />
          </View>
          <RegularText
            fontSize={13}
            color={colors.gray}
            style={styles.searchCount}
          >
            {query.trim()
              ? matches.length
                ? t("chat.searchCount", {
                    at: Math.min(matchAt, matches.length - 1) + 1,
                    total: matches.length,
                  })
                : t("chat.searchNone")
              : ""}
          </RegularText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("chat.searchOlder")}
            disabled={matches.length < 2}
            hitSlop={6}
            onPress={() => setMatchAt((at) => (at + 1) % matches.length)}
            style={styles.searchStep}
          >
            <ChevronUp
              size={20}
              color={matches.length > 1 ? colors.black : colors.gray}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("chat.searchNewer")}
            disabled={matches.length < 2}
            hitSlop={6}
            onPress={() =>
              setMatchAt((at) => (at - 1 + matches.length) % matches.length)
            }
            style={styles.searchStep}
          >
            <ChevronDown
              size={20}
              color={matches.length > 1 ? colors.black : colors.gray}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
            hitSlop={6}
            onPress={closeSearch}
            style={styles.searchStep}
          >
            <X size={20} color={colors.black} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.bannerHost}>
        <ConnectionBanner />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <View style={styles.flex} onLayout={onLayout}>
          <FlatList
            ref={listRef}
            data={data}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              // Rows not measured yet: get close first, then aim again.
              listRef.current?.scrollToOffset({
                offset: index * averageItemLength,
                animated: false,
              });
              setTimeout(
                () =>
                  listRef.current?.scrollToIndex({
                    index,
                    animated: true,
                    viewPosition: 0.5,
                  }),
                80,
              );
            }}
            inverted={data.length > 0}
            keyExtractor={(item) => item.messageId}
            renderItem={renderItem}
            // Fewer off-screen rows kept alive: long histories open and scroll lighter.
            initialNumToRender={14}
            maxToRenderPerBatch={10}
            windowSize={11}
            removeClippedSubviews={Platform.OS === "android"}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.list,
              // The list is inverted, so its top padding is the gap above the composer. It keeps the
              // newest message and its retry control clear of the floating button's resting place.
              showFloating && data.length > 0
                ? { paddingTop: floatingMenuDiameter(floatingSize) + 22 }
                : null,
            ]}
            onEndReachedThreshold={0.3}
            onEndReached={() => {
              if (hasMore && !loading && messages.length > 0) {
                void dispatch(fetchMessages({ messagesArrayID, older: true }));
              }
            }}
            ListFooterComponent={
              loadingOlder && messages.length > 0 ? (
                <View style={styles.loader}>
                  <ProgressBar
                    style={{ width: 90, alignSelf: "center" }}
                    color={colors.accentOnLight}
                    trackColor="rgba(0,0,0,0.08)"
                    accessibilityLabel={t("common.loading")}
                  />
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              loading ? (
                <View accessibilityLabel={t("common.loading")} style={styles.shimmer}>
                  <ShimmerBubbles tone="light" />
                </View>
              ) : (
                <EmptyState
                  icon={
                    <MessageCircleHeart
                      size={30}
                      color={colors.accentOnLight}
                    />
                  }
                  title={t("chat.noMessages")}
                  message={t("chat.noMessagesHint")}
                  tint={colors.black}
                />
              )
            }
          />
          {showFloating && area.height > 0 && !peerDeleted && !blockedPeer ? (
            <FloatingMenu
              size={floatingSize}
              // One saved place for every chat: left somewhere (or tucked away), it stays there.
              spotKey="chat"
              labels={floatingLabels}
              onAction={onFloatingAction}
              bounds={area}
              // Hold the button to record a voice note; letting go sends it.
              onHoldStart={editing ? undefined : () => void startRecording()}
              // Locked: recording carries on, and the bar at the bottom sends or cancels it.
              onHoldLock={() => undefined}
              lockLabel={t("chat.lockRecording")}
              onHoldEnd={(cancelled) => {
                if (cancelled) void recorder.cancel();
                else void sendRecording();
              }}
            />
          ) : null}
        </View>

        <View style={styles.footer}>
          {banner ? (
            <View style={styles.reply}>
              <View style={styles.replyBar} />
              <View style={styles.replyBody}>
                <MediumText fontSize={12} color={colors.accentOnLight}>
                  {editing
                    ? t("chat.editing")
                    : t("chat.replyingTo", {
                        name:
                          banner.senderId === userId
                            ? t("common.you")
                            : isGroup
                              ? (memberNames.get(banner.senderId) ?? "")
                              : (peer?.name ?? ""),
                      })}
                </MediumText>
                <RegularText
                  fontSize={13}
                  color={colors.black}
                  numberOfLines={1}
                >
                  {messagePreview(banner)}
                </RegularText>
              </View>
              <IconButton
                label={t("common.cancel")}
                size={32}
                backgroundColor={colors.grayFaded}
                onPress={() => {
                  if (editing) setDraft("");
                  setEditing(null);
                  setReplyTo(null);
                }}
              >
                <X size={16} color={colors.black} />
              </IconButton>
            </View>
          ) : null}

          {isGroup && runningCall && !inThisCall ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void groupCalls.join(runningCall)}
              style={({ pressed }) => [
                styles.joinCall,
                { opacity: pressed ? 0.8 : 1 },
              ]}
            >
              {runningCall.type === "video" ? (
                <Video size={16} color={colors.white} />
              ) : (
                <Phone size={16} color={colors.white} />
              )}
              <MediumText
                fontSize={13}
                color={colors.white}
                numberOfLines={1}
                style={styles.flex}
              >
                {t("groupCalls.running", {
                  count: runningCall.participants.length,
                })}
              </MediumText>
              <MediumText fontSize={13} color={colors.white}>
                {t("groupCalls.join")}
              </MediumText>
            </Pressable>
          ) : null}

          {canAnnounce && !editing ? (
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: alsoToParent }}
              onPress={() => setAlsoToParent((on) => !on)}
              style={[styles.announce, alsoToParent ? styles.announceOn : null]}
            >
              <Megaphone
                size={16}
                color={alsoToParent ? colors.white : colors.black}
              />
              <MediumText
                fontSize={13}
                color={alsoToParent ? colors.white : colors.black}
                numberOfLines={1}
                style={styles.flex}
              >
                {t("groups.announceTo", { name: groupMeta?.parentName ?? "" })}
              </MediumText>
              <View
                style={[
                  styles.announceDot,
                  alsoToParent ? styles.announceDotOn : null,
                ]}
              />
            </Pressable>
          ) : null}

          <ShareMenu
            visible={!editing && hasShareTrigger(draft)}
            peerId={isGroup ? null : receiverId || null}
            groupId={isGroup ? messagesArrayID.slice(1) : null}
            groupMembers={groupPeers}
            peerName={peer?.name ?? ""}
            onDone={() => setDraft((current) => withoutShareTrigger(current))}
            onShareProfile={(card) =>
              void deliver(
                sendMessage({
                  messagesArrayID,
                  senderId: userId,
                  receiverId,
                  type: "text",
                  text: `🪪 ${card.name}`,
                  profileCard: card,
                }),
              )
            }
          />

          {peerDeleted ? (
            <View style={styles.blockedBar}>
              <UserX size={18} color={colors.black} />
              <RegularText fontSize={14} color={colors.black} style={styles.flex1}>
                {t("chat.accountDeletedNote", { name: peer?.name ?? "" })}
              </RegularText>
            </View>
          ) : !isGroup && receiverId && isBlocked(receiverId) ? (
            <View style={styles.blockedBar}>
              <RegularText
                fontSize={14}
                color={colors.black}
                style={styles.flex1}
              >
                {t("block.youBlocked", { name: peer?.name ?? "" })}
              </RegularText>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  void unblockUser(receiverId).catch((caught: unknown) =>
                    toast.showError(toApiError(caught).code),
                  )
                }
                hitSlop={8}
              >
                <MediumText fontSize={14} color={colors.black}>
                  {t("block.unblockShort")}
                </MediumText>
              </Pressable>
            </View>
          ) : recorder.recording ? (
            <RecordingBar
              durationMs={recorder.durationMs}
              live={recorder.live}
              sending={sendingVoice}
              label={t("chat.recording")}
              cancelLabel={t("chat.cancelRecording")}
              sendLabel={t("chat.sendRecording")}
              onCancel={() => void recorder.cancel()}
              onSend={() => void sendRecording()}
            />
          ) : (
            <Composer
              tone="light"
              value={draft}
              onChangeText={onChangeDraft}
              onSend={() => void submit()}
              placeholder={t("chat.placeholder")}
              sendLabel={t("common.send")}
              busy={savingEdit}
              idleAction={
                // The floating button records (hold it); the mic only returns when that button is turned off.
                editing || showFloating ? undefined : (
                  <IconButton
                    label={t("chat.recordHint")}
                    size={50}
                    backgroundColor={colors.black}
                    onPress={() => void startRecording()}
                  >
                    <Mic size={20} color={colors.white} />
                  </IconButton>
                )
              }
              left={
                editing ? undefined : (
                  <View style={styles.leftActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("chat.sendPhoto")}
                      hitSlop={8}
                      onPress={choosePhoto}
                      style={styles.attach}
                    >
                      <ImagePlus size={20} color={colors.gray} />
                    </Pressable>
                    {/* The floating button's camera, kept reachable when that button is turned off. */}
                    {showFloating ? null : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t("chat.camera")}
                        hitSlop={8}
                        onPress={() => onFloatingAction("camera")}
                        style={styles.attach}
                      >
                        <Camera size={20} color={colors.gray} />
                      </Pressable>
                    )}
                  </View>
                )
              }
            />
          )}
        </View>
      </KeyboardAvoidingView>

      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
      <MessageActions
        message={selected}
        mine={selected?.senderId === userId}
        myReaction={myReaction}
        onClose={() => setSelected(null)}
        onReact={(reaction) => void react(reaction)}
        onAction={onAction}
      />
      <Sheet
        visible={callPick !== null}
        onClose={() => setCallPick(null)}
        closeLabel={t("common.close")}
      >
        {callPick ? (
          <>
            <BoldText fontSize={18}>
              {t(
                callPick.type === "video"
                  ? "groupCalls.pickVideo"
                  : "groupCalls.pickAudio",
              )}
            </BoldText>
            <RegularText fontSize={13} color={colors.gray}>
              {t("groupCalls.pickHint", { max: GROUP_CALL_MAX })}
            </RegularText>
            <ScrollView style={styles.pickList}>
              {(group?.members ?? [])
                .filter((member) => member.user._id !== userId)
                .map((member) => {
                  const on = callPick.ids.has(member.user._id);
                  const full = !on && callPick.ids.size >= GROUP_CALL_MAX - 1;
                  return (
                    <Pressable
                      key={member.user._id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on, disabled: full }}
                      disabled={full}
                      onPress={() =>
                        setCallPick((current) => {
                          if (!current) return current;
                          const ids = new Set(current.ids);
                          if (ids.has(member.user._id))
                            ids.delete(member.user._id);
                          else ids.add(member.user._id);
                          return { ...current, ids };
                        })
                      }
                      style={[styles.pickRow, { opacity: full ? 0.4 : 1 }]}
                    >
                      <Avatar
                        uri={member.user.profilePictureUrl}
                        name={member.user.name}
                        size={38}
                        online={member.user.online}
                      />
                      <MediumText
                        fontSize={15}
                        numberOfLines={1}
                        style={styles.flex}
                      >
                        {member.user.name}
                      </MediumText>
                      <View
                        style={[styles.pickBox, on ? styles.pickBoxOn : null]}
                      >
                        {on ? <Check size={14} color={colors.black} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              disabled={callPick.ids.size === 0}
              onPress={() => {
                const pick = callPick;
                setCallPick(null);
                void groupCalls.start(messagesArrayID, pick.type, [
                  ...pick.ids,
                ]);
              }}
              style={({ pressed }) => [
                styles.pickGo,
                { opacity: callPick.ids.size === 0 ? 0.4 : pressed ? 0.8 : 1 },
              ]}
            >
              {callPick.type === "video" ? (
                <Video size={18} color={colors.black} />
              ) : (
                <Phone size={18} color={colors.black} />
              )}
              <MediumText fontSize={15} color={colors.black}>
                {t("groupCalls.callCount", { count: callPick.ids.size })}
              </MediumText>
            </Pressable>
          </>
        ) : null}
      </Sheet>
      <Sheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        closeLabel={t("common.close")}
      >
        {[
          {
            key: "search",
            Icon: Search,
            label: t("chat.search"),
            on: searching,
            run: () => (searching ? closeSearch() : setSearching(true)),
          },
          {
            key: "translate",
            Icon: Languages,
            label: t("chat.translate"),
            on: translationOn,
            toggle: true,
            run: toggleTranslation,
          },
          {
            key: "language",
            Icon: Globe,
            label: t("chat.translateTo"),
            on: false,
            value: languageName(targetLanguage),
            // The menu sheet must finish closing before the language sheet opens.
            run: () => setTimeout(() => setChoosingChatLanguage(true), 350),
          },
          {
            key: "profile",
            Icon: UserRound,
            label: isGroup ? t("groups.info") : t("chat.viewProfile"),
            on: false,
            run: openProfile,
          },
          ...(peerDeleted
            ? []
            : [
                {
                  key: "contact",
                  Icon: Contact,
                  label: t("chat.shareContact"),
                  on: false,
                  run: () => router.push({ pathname: "/chat/share-contact", params: { id: messagesArrayID } }),
                },
              ]),
          {
            key: "prefs",
            Icon: SlidersHorizontal,
            label: t("chat.preferences"),
            on: false,
            run: () => router.push("/settings/floating-button"),
          },
        ].map(({ key, Icon, label, on, run, toggle, value }: MenuItem) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!toggle) setMenuOpen(false);
              run();
            }}
            style={({ pressed }) => [
              styles.menuRow,
              pressed ? { opacity: 0.6 } : null,
            ]}
          >
            <View style={[styles.menuIcon, on ? styles.menuIconOn : null]}>
              <Icon size={20} color={on ? colors.black : colors.white} />
            </View>
            <MediumText fontSize={16} style={styles.flex}>
              {label}
            </MediumText>
            {value ? (
              <RegularText fontSize={14} color={colors.gray} numberOfLines={1} style={styles.menuValue}>
                {value}
              </RegularText>
            ) : null}
            {toggle ? (
              <Switch
                value={on}
                pointerEvents="none"
                trackColor={{ true: colors.switchOn, false: colors.gray65 }}
                ios_backgroundColor={colors.gray65}
                thumbColor={colors.pureWhite}
              />
            ) : on ? (
              <Check size={18} color={colors.white} />
            ) : null}
          </Pressable>
        ))}
      </Sheet>

      <LanguageSheet
        visible={choosingChatLanguage}
        title={t("chat.translateTo")}
        selected={targetLanguage}
        onChoose={(code) => void chooseChatLanguage(code)}
        onClose={() => setChoosingChatLanguage(false)}
      />
      <LanguageSheet
        visible={choosingLanguage !== null}
        title={t("chat.translateTo")}
        selected={
          choosingLanguage
            ? (overrides[choosingLanguage.messageId] ?? targetLanguage)
            : null
        }
        onChoose={chooseLanguage}
        onClose={() => setChoosingLanguage(null)}
      />
      <ForwardSheet
        visible={forwarding !== null}
        onClose={() => setForwarding(null)}
        onSend={forwardTo}
        excludeId={forwarding?.messagesArrayID}
      />
      <MediaViewer media={viewer} onClose={() => setViewer(null)} />
      <Sheet
        visible={attachOpen}
        onClose={() => setAttachOpen(false)}
        closeLabel={t("common.close")}
      >
        <BoldText fontSize={18}>{t("chat.chooseSource")}</BoldText>
        {(
          [
            {
              key: "camera",
              Icon: Camera,
              label: t("chat.camera"),
              source: "camera",
              video: false,
            },
            {
              key: "record",
              Icon: Video,
              label: t("chat.recordVideo"),
              source: "camera",
              video: true,
            },
            {
              key: "photos",
              Icon: Images,
              label: t("chat.library"),
              source: "library",
              video: false,
            },
            {
              key: "videos",
              Icon: Film,
              label: t("chat.videoLibrary"),
              source: "library",
              video: true,
            },
          ] as const
        ).map(({ key, Icon, label, source, video }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            onPress={() => {
              const once = viewOnce;
              setAttachOpen(false);
              setViewOnce(false);
              void sendPhoto(source, video, once);
            }}
            style={({ pressed }) => [
              styles.attachRow,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Icon size={20} color={colors.white} />
            <MediumText fontSize={16}>{label}</MediumText>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAttachOpen(false);
            router.push({ pathname: "/chat/share-contact", params: { id: messagesArrayID } });
          }}
          style={({ pressed }) => [styles.attachRow, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Contact size={20} color={colors.white} />
          <MediumText fontSize={16}>{t("chat.shareContact")}</MediumText>
        </Pressable>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: viewOnce }}
          onPress={() => setViewOnce((on) => !on)}
          style={[styles.onceToggle, viewOnce ? styles.onceToggleOn : null]}
        >
          <Eye size={18} color={viewOnce ? colors.black : colors.white} />
          <View style={styles.flex}>
            <MediumText
              fontSize={15}
              color={viewOnce ? colors.black : colors.white}
            >
              {t("chat.viewOnce")}
            </MediumText>
            <RegularText
              fontSize={12}
              color={viewOnce ? colors.black : colors.gray}
            >
              {t("chat.viewOnceHint")}
            </RegularText>
          </View>
          <View style={[styles.onceDot, viewOnce ? styles.onceDotOn : null]} />
        </Pressable>
      </Sheet>
      <LinkActionsSheet url={linkFor} onClose={() => setLinkFor(null)} onOpenHere={openUrl} />
    </Screen>
  );
}

interface MenuItem {
  key: string;
  Icon: typeof Search;
  label: string;
  on: boolean;
  run: () => void;
  /** Shown as a switch, and the menu stays open when it flips. */
  toggle?: boolean;
  /** The current choice, shown at the end of the row. */
  value?: string;
}

const styles = StyleSheet.create({
  menuValue: { maxWidth: 140 },
  flex1: { flex: 1 },
  blockedBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.pureWhite,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginHorizontal: 12,
    marginBottom: 8,
  },
  flex: { flex: 1 },
  attachRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
  },
  onceToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 8,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.gray65,
  },
  onceToggleOn: {
    backgroundColor: colors.pureWhite,
    borderColor: colors.pureWhite,
  },
  onceDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.white,
  },
  onceDotOn: { backgroundColor: colors.black, borderColor: colors.black },
  joinCall: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
  },
  pickList: { maxHeight: 340 },
  pickRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  pickBox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  pickBoxOn: { backgroundColor: colors.white },
  pickGo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    marginTop: 6,
  },
  sender: { marginLeft: 14, marginBottom: 2, marginTop: 6 },
  senderMine: {
    alignSelf: "flex-end",
    marginRight: 14,
    marginBottom: 2,
    marginTop: 6,
  },
  announce: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0,0,0,0.06)",
  },
  announceOn: { backgroundColor: colors.black },
  announceDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.black,
  },
  announceDotOn: { backgroundColor: colors.white, borderColor: colors.white },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 8,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  menuIconOn: { backgroundColor: colors.white },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  searchCount: { minWidth: 44, textAlign: "center" },
  searchStep: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  matchRow: { backgroundColor: "#FDE68A80", borderRadius: radius.lg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  back: {
    width: 34,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  identity: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  titles: { flex: 1 },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerButtonActive: { backgroundColor: colors.black },
  bannerHost: { paddingHorizontal: 12 },
  list: { paddingHorizontal: 12, paddingVertical: 10, flexGrow: 1 },
  loader: { marginVertical: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  shimmer: { paddingHorizontal: 4 },
  day: {
    alignSelf: "center",
    backgroundColor: colors.pureWhite,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginVertical: 10,
  },
  footer: { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8, gap: 8 },
  reply: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.pureWhite,
    borderRadius: radius.lg,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  replyBar: {
    width: 3,
    alignSelf: "stretch",
    borderRadius: 2,
    backgroundColor: colors.black,
  },
  replyBody: { flex: 1, gap: 2 },
  attach: { height: 50, justifyContent: "center", paddingRight: 10 },
  leftActions: { flexDirection: "row", alignItems: "center" },
});

import {
  AudioLines,
  Eye,
  EyeClosed,
  EyeOff,
  Gamepad2,
  Play,
  ChevronDown,
  CircleAlert,
  CircleDashed,
  CornerUpLeft,
  Languages,
  Coins,
  IdCard,
  Forward,
  Ban,
  Pencil,
  MessageSquareText,
  UserPlus,
  Contact,
} from 'lucide-react-native';
import { memo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Avatar, BoldText, MediumText, ProgressBar, RegularText, CachedImage } from '@/components/ui';
import { useUploadProgress } from '@/hooks/useUploadProgress';
import { usePlayback } from '@/services/audioPlayback';
import { colors, radius } from '@/theme';

import { BigEmoji, ReactionBadge, emojiOnly } from './AnimatedEmoji';
import type { ContactCard, Message } from '@/types/shared';
import { formatClock, formatDay, isSameDay } from '@/utils/time';

/** A time in the message's timeline: just the clock today, with the day otherwise. */
const stamp = (at: string | number) => (isSameDay(new Date(at).getTime(), Date.now()) ? formatClock(at) : `${formatDay(at)} ${formatClock(at)}`);

import { useAppSelector } from '@/store/hooks';
import { linksIn, splitLinks } from '@/services/openLink';
import { clipLong } from '@/utils/clipLong';
import { LinkPreviewCard } from './LinkPreviewCard';
import { formatCoins } from '@/utils/coins';
import { VoiceNotePlayer } from './VoiceNotePlayer';

interface MessageBubbleProps {
  message: Message;
  mine: boolean;
  failed: boolean;
  /** Language this message is translated into (default or per-message choice); null hides translations. */
  translationLanguage: string | null;
  /** Display name of `translationLanguage`. */
  translationLabel: string;
  translating: boolean;
  preparingAudio: boolean;
  showStatusLabel: boolean;
  onLongPress: (message: Message) => void;
  onRetry: (message: Message) => void;
  onSpeak: (message: Message) => void;
  /** Opens the language list to translate just this message into another language. */
  onChangeLanguage: (message: Message) => void;
  onOpenImage: (url: string) => void;
  /** Opens or joins the game table a message invites to. */
  onOpenGame?: (message: Message) => void;
  /** Plays a video message. */
  onOpenVideo?: (url: string) => void;
  /** Opens a view-once photo or video (once). */
  onOpenViewOnce?: (message: Message) => void;
  /** Opens a web link inside the app. */
  onOpenLink?: (url: string) => void;
  /** Long press on a link: open in the phone's browser, copy or share. */
  onLinkActions?: (url: string) => void;
  /** Opens a shared professional profile. */
  onOpenProfile?: (userId: string) => void;
  /** My deleted text message: put its words back in the composer to edit and resend. */
  onRecall?: (message: Message) => void;
  /** A shared contact: message them, or invite them if they aren't on ChatWazobia. */
  onOpenContact?: (card: ContactCard) => void;
}

/** Drawn inside the bubble; on my black bubbles the grey marks read as light grey. */
/** Time and marks on my black bubbles. */
const META_ON_DARK = '#FFFFFFA6';

function StatusIcon({ message, failed }: { message: Message; failed: boolean }) {
  if (failed) return <CircleAlert size={14} color={colors.pureWhite} />;
  switch (message.status) {
    // Three states only. Sending: dashed circle. Unread (sent or delivered): closed eye. Read: open eye, in green.
    case 'pending':
      return <CircleDashed size={13} color={colors.gray} />;
    case 'sent':
    case 'delivered':
      return <EyeClosed size={15} color={colors.gray} />;
    default:
      return <Eye size={15} color={colors.switchOn} strokeWidth={2.4} />;
  }
}

/** How far a photo or voice note I am sending has uploaded. */
function UploadBar({ messageId, label }: { messageId: string; label: string }) {
  const progress = useUploadProgress(messageId);
  if (progress === null) return null;
  return <ProgressBar progress={progress} height={3} style={styles.upload} accessibilityLabel={label} />;
}

function summariseReactions(message: Message): { emoji: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const reaction of message.reactions) counts.set(reaction.reaction, (counts.get(reaction.reaction) ?? 0) + 1);
  return [...counts.entries()].map(([emoji, count]) => ({ emoji, count }));
}

function imageSize(message: Message): { width: number; height: number } {
  const width = message.media?.width ?? 0;
  const height = message.media?.height ?? 0;
  const box = 220;
  if (!width || !height) return { width: box, height: box };
  const ratio = Math.min(1.6, Math.max(0.6, height / width));
  return { width: box, height: Math.round(box * ratio) };
}

function MessageBubbleBase({
  message,
  mine,
  failed,
  translationLanguage,
  translationLabel,
  translating,
  preparingAudio,
  showStatusLabel,
  onLongPress,
  onRetry,
  onSpeak,
  onChangeLanguage,
  onOpenImage,
  onOpenGame,
  onOpenVideo,
  onOpenViewOnce,
  onOpenLink,
  onLinkActions,
  onOpenProfile,
  onRecall,
  onOpenContact,
}: MessageBubbleProps) {
  const { t } = useTranslation();
  // A voice note's words (or their translation) show right away, so it can simply be read.
  const [showTranscript, setShowTranscript] = useState(true);
  const speech = usePlayback(`${message.messageId}:speech`);
  const textColor = mine ? colors.pureWhite : colors.bubbleTheirsText;
  const reactions = summariseReactions(message);
  // A message of only a few emoji is drawn big and lively, without a bubble behind it.
  const bigEmoji = message.type === 'text' && !message.deleteTrue && !message.repliedMessageId && !message.forwarded ? emojiOnly(message.text) : null;

  const original = message.type === 'voice' ? (message.transcription?.text ?? '') : message.text;
  const translation = translationLanguage ? message.translations[translationLanguage]?.text : undefined;
  const hasTranslation = Boolean(translation) && translation?.trim().toLowerCase() !== original.trim().toLowerCase();
  // Preview the first link of the original text (translations may change the address).
  const firstLink = message.type === 'text' && !message.gameInvite ? (linksIn(message.text)[0] ?? null) : null;
  // Every message I received with words can be translated, voice notes too (once their words are known), into
  // any language or Nigerian dialect; with none chosen yet the chip simply offers to translate.
  const canTranslate = !mine && !message.credits && !message.profileCard && !message.contactCard && !bigEmoji && original.trim().length > 0 && message.status !== 'pending';
  const transcription = message.transcription;
  const isMedia = (message.type === 'image' || message.type === 'video') && !message.viewOnce;
  const [showTimes, setShowTimes] = useState(false);
  /** A long message shows its start and a "See more"; tapping it shows the rest. */
  const [expanded, setExpanded] = useState(false);
  const long = clipLong(message.text ?? '');
  const shownText = long && !expanded ? long : (message.text ?? '');

  if (message.deleteTrue) return <DeletedRow message={message} mine={mine} onRecall={onRecall} />;

  const statusLabel = failed ? t('chat.failed') : t(message.status === 'pending' ? 'chat.sending' : message.status === 'read' ? 'chat.read' : 'chat.unread');

  return (
    <View style={[styles.wrap, mine ? styles.wrapMine : styles.wrapTheirs]}>
      {message.forwarded ? (
        <View style={[styles.forwardedRow, mine ? styles.forwardedMine : null]}>
          <Forward size={13} color={colors.white} />
          <MediumText fontSize={12} color={colors.white}>
            {t('chat.forwardedLabel')}
          </MediumText>
        </View>
      ) : null}
      {message.repliedMessageId ? (
        <View style={[styles.replyChip, mine ? styles.chipMine : styles.chipTheirs]}>
          <CornerUpLeft size={12} color={colors.gray} />
          <RegularText fontSize={12} color={colors.black} numberOfLines={1} style={styles.replyText}>
            {message.repliedMessage || t('chat.reply')}
          </RegularText>
        </View>
      ) : null}

      {/* The bubble and its reactions share one box, so reactions sit on the bubble's own corner. */}
      <View style={reactions.length > 0 ? styles.bubbleBoxReacted : null}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('chat.react')}
          delayLongPress={280}
          onLongPress={() => onLongPress(message)}
          onPress={failed ? () => onRetry(message) : undefined}
          style={[
            styles.bubble,
            mine ? styles.bubbleMine : styles.bubbleTheirs,
            (message.type === 'image' || message.type === 'video') && !message.viewOnce ? styles.bubbleImage : null,
            bigEmoji ? styles.bubbleEmoji : null,
          ]}
        >
          {message.viewOnce ? <ViewOnceRow message={message} mine={mine} onOpen={onOpenViewOnce} /> : null}

          {message.type === 'video' && message.media && !message.viewOnce ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chat.playVideo')}
              delayLongPress={280}
              onLongPress={() => onLongPress(message)}
              onPress={() => message.media?.url && onOpenVideo?.(message.media.url)}
              style={[styles.video, imageSize(message)]}
            >
              {message.media.posterUrl ? <CachedImage uri={message.media.posterUrl} style={[styles.image, imageSize(message)]} resizeMode="cover" /> : null}
              <View style={styles.playBadge}>
                <Play size={22} color={colors.black} fill={colors.black} />
              </View>
              {message.media.durationMs ? (
                <View style={styles.videoTime}>
                  <MediumText fontSize={12} color={colors.pureWhite}>
                    {formatClip(message.media.durationMs)}
                  </MediumText>
                </View>
              ) : null}
            </Pressable>
          ) : null}

          {message.type === 'image' && message.media && !message.viewOnce ? (
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel={t('chat.photo')}
              delayLongPress={280}
              onLongPress={() => onLongPress(message)}
              onPress={() => message.media && onOpenImage(message.media.url)}
            >
              <CachedImage uri={message.media.url} style={[styles.image, imageSize(message)]} resizeMode="cover" />
            </Pressable>
          ) : null}

          {message.type === 'voice' && message.media ? (
            <View style={styles.voice}>
              <View style={styles.voiceRow}>
                <VoiceNotePlayer
                  playbackKey={`${message.messageId}:voice`}
                  url={message.media.url}
                  durationMs={message.media.durationMs ?? 0}
                  waveform={message.media.waveform}
                  mine={mine}
                  playLabel={t('chat.voiceNote')}
                  pauseLabel={t('chat.voiceNote')}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.transcript')}
                  hitSlop={8}
                  onPress={() => setShowTranscript((value) => !value)}
                  style={[styles.aa, { borderColor: mine ? '#FFFFFF66' : '#00000033' }]}
                >
                  <BoldText fontSize={12} color={textColor}>
                    Aa
                  </BoldText>
                </Pressable>
              </View>
              {showTranscript ? (
                <RegularText fontSize={14} color={textColor} selectable>
                  {transcription?.status === 'done'
                    ? transcription.text.trim() || t('chat.noWordsHeard')
                    : transcription?.status === 'failed'
                      ? t('chat.transcriptionFailed')
                      : t('chat.transcribing')}
                </RegularText>
              ) : null}
              {hasTranslation ? <TranslatedText text={translation!} color={textColor} mine={mine} label={translationLabel} /> : null}
            </View>
          ) : null}

          {mine && message.media && message.status === 'pending' && !failed ? <UploadBar messageId={message.messageId} label={t('chat.sending')} /> : null}

          {message.credits && !message.deleteTrue ? (
            <View
              style={styles.coins}
              accessible
              accessibilityLabel={
                message.credits.recipients?.length
                  ? `${t('shareCredits.cwc', { count: message.credits.amount, amount: formatCoins(message.credits.amount) })}, ${t('groupCoins.cardTo', { names: message.credits.recipients.map((r) => r.name).join(', ') })}`
                  : mine
                    ? t('shareCredits.cardSent', {
                        count: message.credits.amount,
                        amount: formatCoins(message.credits.amount),
                      })
                    : t('shareCredits.cardReceived', {
                        count: message.credits.amount,
                        amount: formatCoins(message.credits.amount),
                      })
              }
            >
              <View style={[styles.coinIcon, { backgroundColor: mine ? colors.pureWhite : colors.black }]}>
                <Coins size={20} color={mine ? colors.black : colors.white} />
              </View>
              <View style={styles.coinText}>
                <BoldText fontSize={22} color={textColor}>
                  {t('shareCredits.cwc', {
                    count: message.credits.amount,
                    amount: formatCoins(message.credits.amount),
                  })}
                </BoldText>
                <RegularText fontSize={12} color={textColor} style={styles.dim}>
                  {message.credits.recipients?.length
                    ? t('groupCoins.cardTo', {
                        names: namesLine(
                          message.credits.recipients.map((r) => r.name),
                          t('groupCoins.andMore', {
                            count: message.credits.recipients.length - 3,
                          }),
                        ),
                      })
                    : mine
                      ? t('shareCredits.cardSentShort')
                      : t('shareCredits.cardReceivedShort')}
                </RegularText>
              </View>
            </View>
          ) : null}

          {message.contactCard ? (
            <View style={[styles.profileCard, { backgroundColor: mine ? '#FFFFFF1F' : '#0000000D' }]}>
              {/* Says what this is: someone's contact being passed on, not the sender's own card. */}
              <View style={styles.contactLabel}>
                <Contact size={13} color={textColor} />
                <MediumText fontSize={12} color={textColor} style={styles.dim}>
                  {t('chat.sharedContact')}
                </MediumText>
              </View>
              <View style={styles.profileTop}>
                <Avatar uri={message.contactCard.profilePictureUrl} name={message.contactCard.name} size={44} />
                <View style={styles.profileText}>
                  <BoldText fontSize={15} color={textColor} numberOfLines={1}>
                    {message.contactCard.name}
                  </BoldText>
                  <RegularText fontSize={13} color={textColor} numberOfLines={1} style={styles.dim}>
                    {message.contactCard.phoneNumber}
                  </RegularText>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={!onOpenContact}
                onPress={() => onOpenContact?.(message.contactCard!)}
                style={({ pressed }) => [
                  styles.profileOpen,
                  {
                    borderTopColor: mine ? '#FFFFFF33' : '#00000014',
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                {message.contactCard.userId ? <MessageSquareText size={15} color={textColor} /> : <UserPlus size={15} color={textColor} />}
                <MediumText fontSize={13} color={textColor}>
                  {t(message.contactCard.userId ? 'profile.message' : 'common.invite')}
                </MediumText>
              </Pressable>
            </View>
          ) : null}

          {message.profileCard && !message.deleteTrue ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('proProfile.openCard', {
                name: message.profileCard.name,
              })}
              disabled={!onOpenProfile}
              onPress={() => onOpenProfile?.(message.profileCard!.userId)}
              style={({ pressed }) => [
                styles.profileCard,
                {
                  backgroundColor: mine ? '#FFFFFF1F' : '#0000000D',
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <View style={styles.profileTop}>
                <Avatar userId={message.profileCard.userId} uri={message.profileCard.profilePictureUrl} name={message.profileCard.name} size={44} />
                <View style={styles.profileText}>
                  <BoldText fontSize={15} color={textColor} numberOfLines={1}>
                    {message.profileCard.name}
                  </BoldText>
                  <RegularText fontSize={13} color={textColor} numberOfLines={2} style={styles.dim}>
                    {message.profileCard.title}
                  </RegularText>
                  {message.profileCard.handle ? (
                    <RegularText fontSize={12} color={textColor} style={styles.dim}>
                      @{message.profileCard.handle}
                    </RegularText>
                  ) : null}
                </View>
              </View>
              <View style={[styles.profileOpen, { borderTopColor: mine ? '#FFFFFF33' : '#00000014' }]}>
                <IdCard size={15} color={textColor} />
                <MediumText fontSize={13} color={textColor}>
                  {t('proProfile.viewProfile')}
                </MediumText>
              </View>
            </Pressable>
          ) : null}

          {bigEmoji ? <BigEmoji emoji={bigEmoji} /> : null}
          {message.text && !bigEmoji && !message.credits && !message.profileCard && !message.contactCard ? (
            <BoldText fontSize={15} color={textColor} selectable style={message.type === 'image' ? styles.caption : null}>
              {onOpenLink
                ? splitLinks(shownText).map((part, index) =>
                    part.url ? (
                      <BoldText key={index} fontSize={15} color={textColor} style={styles.link} onPress={() => onOpenLink(part.url!)} onLongPress={onLinkActions ? () => onLinkActions(part.url!) : undefined}>
                        {part.text}
                      </BoldText>
                    ) : (
                      part.text
                    ),
                  )
                : shownText}
              {long ? (
                <BoldText fontSize={15} color={mine ? colors.white : colors.gray} onPress={() => setExpanded((value) => !value)} style={styles.seeMore}>
                  {expanded ? `  ${t('chat.seeLess')}` : `… ${t('chat.seeMore')}`}
                </BoldText>
              ) : null}
            </BoldText>
          ) : null}
          {/* Received in two forms at once: the words as sent, and their translation beneath. */}
          {message.type !== 'voice' && hasTranslation && message.text ? <TranslatedText text={translation!} color={textColor} mine={mine} label={translationLabel} /> : null}

          {firstLink && onOpenLink && !message.deleteTrue ? <LinkPreviewCard url={firstLink} mine={mine} onOpen={onOpenLink} onLongPress={onLinkActions} /> : null}

          {message.gameInvite && onOpenGame ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onOpenGame(message)}
              style={({ pressed }) => [
                styles.game,
                {
                  backgroundColor: mine ? colors.pureWhite : colors.black,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Gamepad2 size={16} color={mine ? colors.black : colors.white} />
              <MediumText fontSize={14} color={mine ? colors.black : colors.white}>
                {mine ? t('games.openTable') : t('games.playInvite')}
              </MediumText>
            </Pressable>
          ) : null}

          {/* Time, delivery state and its word sit inside the message. On my messages a tap shows
            when it was sent, delivered and read. */}
          {mine && showTimes ? (
            <View style={[styles.times, isMedia ? styles.inMetaMedia : null]}>
              {(
                [
                  ['sent', message.status === 'pending' ? null : message.timestamp],
                  ['read', message.readAt],
                ] as const
              ).map(([step, at]) => (
                <View key={step} style={styles.timeRow}>
                  <RegularText fontSize={11} color={META_ON_DARK}>
                    {t(`chat.${step}`)}
                  </RegularText>
                  <MediumText fontSize={11} color={at ? colors.pureWhite : META_ON_DARK}>
                    {at ? stamp(at) : '—'}
                  </MediumText>
                </View>
              ))}
            </View>
          ) : null}
          <Pressable
            accessibilityRole={mine ? 'button' : undefined}
            accessibilityLabel={mine ? statusLabel : undefined}
            disabled={!mine || failed}
            hitSlop={8}
            onPress={() => setShowTimes((value) => !value)}
            style={[styles.inMeta, isMedia ? styles.inMetaMedia : null]}
          >
            {message.editingTrue ? (
              <RegularText fontSize={11} color={mine ? META_ON_DARK : colors.gray}>
                {t('chat.edited')}
              </RegularText>
            ) : null}
            <RegularText fontSize={11} color={mine ? META_ON_DARK : colors.gray}>
              {formatClock(message.timestamp)}
            </RegularText>
            {mine ? <StatusIcon message={message} failed={failed} /> : null}
            {mine && (showStatusLabel || failed || showTimes) ? (
              <MediumText fontSize={11} color={failed ? colors.pureWhite : META_ON_DARK}>
                {statusLabel}
              </MediumText>
            ) : null}
          </Pressable>

          {reactions.length > 0 ? (
            <View style={[styles.reactions, mine ? styles.reactionsMine : styles.reactionsTheirs]}>
              {reactions.map((reaction, index) => (
                <ReactionBadge key={reaction.emoji} emoji={reaction.emoji} count={reaction.count} onMine={mine} index={index} />
              ))}
            </View>
          ) : null}
        </Pressable>
      </View>

      {canTranslate ? (
        <View style={styles.translation}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chat.translateTo')}
            accessibilityValue={{ text: translationLabel }}
            hitSlop={6}
            onPress={() => onChangeLanguage(message)}
            style={styles.chip}
          >
            <Languages size={13} color={colors.black} />
            <MediumText fontSize={12} color={colors.black} numberOfLines={1} style={styles.chipText}>
              {translating ? t('chat.translating') : translationLabel}
            </MediumText>
            {translating ? <ActivityIndicator size="small" color={colors.black} /> : <ChevronDown size={13} color={colors.black} />}
          </Pressable>
          {hasTranslation ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chat.hear')}
              hitSlop={6}
              onPress={() => onSpeak(message)}
              style={[styles.speak, speech.playing ? styles.speakActive : null]}
            >
              {preparingAudio ? <ActivityIndicator size="small" color={colors.pureWhite} /> : <AudioLines size={15} color={colors.pureWhite} />}
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export const MessageBubble = memo(MessageBubbleBase);

/** The translation under the original, set apart by a thin line and the language it is in. */
function TranslatedText({ text, color, mine, label }: { text: string; color: string; mine: boolean; label: string }) {
  const { t } = useTranslation();
  // A long translation is cut too, with its own "See more".
  const [expanded, setExpanded] = useState(false);
  const long = clipLong(text);
  return (
    <View style={[styles.translated, { borderTopColor: mine ? '#FFFFFF33' : '#00000018' }]}>
      <View style={styles.translatedLabel}>
        <Languages size={11} color={color} />
        <MediumText fontSize={11} color={color} style={styles.dim} numberOfLines={1}>
          {label}
        </MediumText>
      </View>
      <RegularText fontSize={15} color={color} selectable>
        {long && !expanded ? long : text}
        {long ? (
          <RegularText fontSize={15} color={color} onPress={() => setExpanded((value) => !value)} style={styles.seeMore}>
            {expanded ? `  ${t('chat.seeLess')}` : `… ${t('chat.seeMore')}`}
          </RegularText>
        ) : null}
      </RegularText>
    </View>
  );
}

const formatClip = (ms: number) => {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** "View once" row: tap to open (receiver), or whether it has been opened (sender). */
/** What's left of a deleted message, for everyone in the chat; its sender may take it back for an hour. */
function DeletedRow({ message, mine, onRecall }: { message: Message; mine: boolean; onRecall?: (message: Message) => void }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  const until = message.recallUntil ? new Date(message.recallUntil).getTime() : 0;
  const canRecall = mine && Boolean(onRecall) && until > now;
  const original = message.deletedOriginal;
  // The button goes away by itself when the hour runs out.
  useEffect(() => {
    if (!canRecall) return;
    const timer = setTimeout(() => setNow(Date.now()), until - now + 50);
    return () => clearTimeout(timer);
  }, [canRecall, until, now]);
  return (
    <View style={[styles.wrap, mine ? styles.wrapMine : styles.wrapTheirs]}>
      <View style={[styles.deleted, mine ? styles.deletedMine : null]}>
        <Ban size={14} color={colors.gray} />
        <RegularText fontSize={14} color={colors.gray}>
          {t(mine ? 'chat.youDeleted' : 'chat.wasDeleted')}
        </RegularText>
        <RegularText fontSize={11} color={colors.gray}>
          {formatClock(message.createdAt)}
        </RegularText>
      </View>
      {original && (original.text || original.media) ? (
        // Only accounts allowed to read deleted messages get these; the other person sees just the line above.
        <View style={[styles.original, mine ? styles.deletedMine : null]}>
          <MediumText fontSize={12} color={colors.gray}>
            {t('chat.deletedOriginal')}
          </MediumText>
          {original.media?.url && /^image\//.test(original.media.mimeType) ? (
            <CachedImage uri={original.media.url} style={styles.originalImage} resizeMode="cover" />
          ) : original.media ? (
            <RegularText fontSize={14} color={colors.white}>
              {t('chat.deletedFile')}
            </RegularText>
          ) : null}
          {original.text ? (
            <RegularText fontSize={15} color={colors.white} selectable>
              {original.text}
            </RegularText>
          ) : null}
        </View>
      ) : null}
      {canRecall ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onRecall?.(message)}
          style={({ pressed }) => [styles.recall, mine ? styles.deletedMine : null, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Pencil size={13} color={colors.black} />
          <MediumText fontSize={13} color={colors.black}>
            {t('chat.editResend')}
          </MediumText>
        </Pressable>
      ) : null}
    </View>
  );
}

function ViewOnceRow({ message, mine, onOpen }: { message: Message; mine: boolean; onOpen?: (message: Message) => void }) {
  const { t } = useTranslation();
  const myId = useAppSelector((state) => state.user.user?._id ?? '');
  const video = message.type === 'video';
  const opened = mine ? message.receiverId.length > 0 && message.receiverId.every((id) => message.openedBy.includes(id)) : message.openedBy.includes(myId);
  const canOpen = !mine && !opened && message.status !== 'pending';
  const color = mine ? colors.pureWhite : colors.black;
  const label = mine
    ? opened
      ? t('chat.viewOnceOpened')
      : t(video ? 'chat.viewOnceVideo' : 'chat.viewOncePhoto')
    : opened
      ? t('chat.viewOnceOpened')
      : t(video ? 'chat.viewOnceTapVideo' : 'chat.viewOnceTapPhoto');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !canOpen }}
      disabled={!canOpen}
      onPress={() => onOpen?.(message)}
      style={({ pressed }) => [styles.once, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.onceIcon, { borderColor: color }]}>{opened ? <EyeOff size={14} color={color} /> : <Eye size={14} color={color} />}</View>
      <MediumText fontSize={14} color={color}>
        {label}
      </MediumText>
    </Pressable>
  );
}

/** "Ada, Bayo, Chi" or "Ada, Bayo, Chi and 2 more". */
function namesLine(names: string[], more: string): string {
  return names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} ${more}`;
}

const styles = StyleSheet.create({
  translated: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  translatedLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  contactLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  coinText: { flexShrink: 1 },
  coins: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
    paddingRight: 8,
  },
  coinIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.75 },
  profileCard: {
    borderRadius: radius.md,
    overflow: 'hidden',
    minWidth: 220,
    maxWidth: 280,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
  },
  profileText: { flex: 1, gap: 1 },
  profileOpen: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  seeMore: { textDecorationLine: 'underline' },
  link: { textDecorationLine: 'underline' },
  once: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  onceIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBadge: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFFE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoTime: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: '#000000B3',
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  game: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
  upload: { marginTop: 8 },
  wrap: { maxWidth: '84%', marginVertical: 3, gap: 4 },
  wrapMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  wrapTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  replyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.pureWhite,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: 220,
    borderWidth: 1,
    borderColor: '#0000001A',
  },
  chipMine: { marginRight: 10 },
  chipTheirs: { marginLeft: 10 },
  replyText: { flexShrink: 1 },
  deleted: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  deletedMine: { alignSelf: 'flex-end' },
  original: {
    alignSelf: 'flex-start',
    maxWidth: '80%',
    marginTop: 4,
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  originalImage: { width: 200, height: 200, borderRadius: radius.md },
  recall: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
  },
  forwardedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginBottom: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  forwardedMine: { alignSelf: 'flex-end' },
  bubble: {
    borderRadius: radius.xl,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bubbleMine: {
    backgroundColor: colors.bubbleMine,
    borderBottomRightRadius: 8,
  },
  bubbleTheirs: {
    backgroundColor: colors.bubbleTheirs,
    borderBottomLeftRadius: 8,
  },
  bubbleImage: { padding: 4 },
  // Reactions straddle the top corner: half above the bubble, half on its edge, clear of the words.
  // Room above for the top half of the reactions, which straddle the bubble's top corner.
  bubbleBoxReacted: { marginTop: 22 },
  image: { borderRadius: 20, backgroundColor: colors.grayFaded },
  caption: { paddingHorizontal: 10, paddingVertical: 8 },
  voice: { gap: 8 },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aa: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Sitting on the bubble's top corner, with no pill behind them: top-left on mine, top-right on theirs.
  bubbleEmoji: {
    backgroundColor: 'transparent',
    paddingHorizontal: 2,
    paddingVertical: 0,
  },
  reactions: {
    position: 'absolute',
    top: -22,
    zIndex: 2,
    flexDirection: 'row',
    gap: 2,
  },
  reactionsMine: { left: -22 },
  reactionsTheirs: { right: -22 },
  translation: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#00000033',
    backgroundColor: colors.pureWhite,
  },
  chipText: { maxWidth: 130 },
  speak: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakActive: { backgroundColor: colors.gray },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 6,
  },
  inMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  inMetaMedia: { paddingHorizontal: 10, paddingBottom: 6 },
  times: {
    gap: 2,
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#FFFFFF40',
  },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  metaWithReactions: { marginTop: 2 },
});

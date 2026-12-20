import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import type { Message } from '@/types/shared';

/** Short, original interface sounds (made for ChatWazobia). They follow the phone's silent switch. */
const SOURCES = {
  reactionSend: require('../../assets/sounds/reaction-send.wav'),
  reactionReceive: require('../../assets/sounds/reaction-receive.wav'),
  messageSend: require('../../assets/sounds/message-send.wav'),
  messageReceive: require('../../assets/sounds/message-receive.wav'),
} as const;

export type UiSound = keyof typeof SOURCES;

const players = new Map<UiSound, AudioPlayer>();
const lastPlayed = new Map<UiSound, number>();

/** Plays one interface sound; a burst of the same one plays once. Never throws. */
export function playSound(sound: UiSound): void {
  try {
    const now = Date.now();
    if (now - (lastPlayed.get(sound) ?? 0) < 250) return;
    lastPlayed.set(sound, now);
    let player = players.get(sound);
    if (!player) {
      player = createAudioPlayer(SOURCES[sound]);
      player.volume = 0.6;
      players.set(sound, player);
    }
    void player.seekTo(0).then(() => player?.play()).catch(() => undefined);
  } catch {
    // A missing sound is never worth breaking a chat for.
  }
}

/** Reactions already seen on each message, so an update can tell a fresh reaction apart. */
const knownReactions = new Map<string, string>();
const reactionsKey = (message: Message) => message.reactions.map((entry) => `${entry.reactorId}:${entry.reaction}`).sort().join('|');

/**
 * Picks the sound for a message arriving from the server: a new message from someone else, or
 * someone else's new reaction (on any message I can see). My own echoes stay quiet.
 */
export function soundForIncoming(message: Message, myId: string | null): void {
  const key = reactionsKey(message);
  const before = knownReactions.get(message.messageId);
  knownReactions.set(message.messageId, key);
  if (knownReactions.size > 3000) knownReactions.clear();
  const fresh = Date.now() - new Date(message.timestamp).getTime() < 15_000;
  if (before === undefined && fresh && message.senderId !== myId && message.reactions.length === 0) {
    playSound('messageReceive');
    return;
  }
  const previous = new Set((before ?? '').split('|'));
  const added = message.reactions.some((entry) => entry.reactorId !== myId && !previous.has(`${entry.reactorId}:${entry.reaction}`));
  if (added && (before !== undefined || !fresh)) playSound('reactionReceive');
}

/** Records reactions I just made, so their echo from the server makes no second sound. */
export function rememberReactions(message: Message): void {
  knownReactions.set(message.messageId, reactionsKey(message));
}

import { Copy, CornerUpLeft, Forward, Languages, Pencil, Trash2, Volume2, type LucideIcon, Flag } from 'lucide-react-native';
import { useTranslation } from "react-i18next";
import { useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { BoldText, MediumText, Sheet } from "@/components/ui";
import { colors, radius } from "@/theme";
import type { Message } from "@/types/shared";

export const REACTIONS = ["❤️", "😂", "😭", "😤", "👍", "🥺", "🎉"] as const;

export type MessageAction =
  "reply" | "edit" | "copy" | "translate" | "hear" | "forward" | "report" | "delete";

/** Text, voice notes, photos and videos; not view-once, coins, call logs, invites or cards. */
export function canForward(message: Message): boolean {
  if (message.deleteTrue || message.viewOnce || message.credits || message.callLog || message.captureNotice || message.gameInvite || message.profileCard || message.contactCard) return false;
  if (message.type === "text") return Boolean(message.text.trim());
  return Boolean(message.media?.url);
}

interface MessageActionsProps {
  message: Message | null;
  mine: boolean;
  myReaction: string | null;
  onClose: () => void;
  onReact: (reaction: string | null) => void;
  onAction: (action: MessageAction) => void;
}

/** Long-press bottom sheet: reactions on top, message actions below. */
export function MessageActions({
  message,
  mine,
  myReaction,
  onClose,
  onReact,
  onAction,
}: MessageActionsProps) {
  const { t } = useTranslation();
  // Keeps the last message on screen while the sheet slides away.
  const last = useRef(message);
  if (message) last.current = message;
  const shown = message ?? last.current;
  if (!shown) return null;
  return (
    <Sheet
      visible={message !== null}
      onClose={onClose}
      closeLabel={t("common.close")}
    >
      <ActionsBody
        message={shown}
        mine={mine}
        myReaction={myReaction}
        onReact={onReact}
        onAction={onAction}
      />
    </Sheet>
  );
}

function ActionsBody({
  message,
  mine,
  myReaction,
  onReact,
  onAction,
}: Omit<MessageActionsProps, "message" | "onClose"> & { message: Message }) {
  const { t } = useTranslation();

  const hasText =
    message.type === "voice"
      ? Boolean(message.transcription?.text)
      : Boolean(message.text);
  const sent = message.status !== "pending";
  const actions: {
    key: MessageAction;
    label: string;
    icon: LucideIcon;
    show: boolean;
    danger?: boolean;
  }[] = [
    { key: "reply", label: t("chat.reply"), icon: CornerUpLeft, show: sent },
    {
      key: "edit",
      label: t("chat.edit"),
      icon: Pencil,
      show: mine && sent && message.type === "text",
    },
    { key: "copy", label: t("chat.copy"), icon: Copy, show: hasText },
    {
      key: "translate",
      label: t("chat.translateTo"),
      icon: Languages,
      show: sent && hasText,
    },
    {
      key: "hear",
      label: t("chat.hear"),
      icon: Volume2,
      show: sent && hasText,
    },
    {
      key: "forward",
      label: t("chat.forward"),
      icon: Forward,
      show: sent && canForward(message),
    },
    {
      key: "report",
      label: t("report.flagMessage"),
      icon: Flag,
      show: !mine && sent,
      danger: true,
    },
    {
      key: "delete",
      label: t("chat.delete"),
      icon: Trash2,
      show: mine && sent,
      danger: true,
    },
  ];
  const preview =
    message.type === "voice"
      ? t("chat.voiceNote")
      : message.type === "image" && !message.text
        ? t("chat.photo")
        : message.text;

  return (
    <View style={styles.sheet}>
      {sent ? (
        <View style={styles.reactions}>
          {REACTIONS.map((reaction) => {
            const active = myReaction === reaction;
            return (
              <Pressable
                key={reaction}
                accessibilityRole="button"
                accessibilityLabel={reaction}
                onPress={() => onReact(active ? null : reaction)}
                style={[styles.reaction, active ? styles.reactionActive : null]}
              >
                <BoldText fontSize={22}>{reaction}</BoldText>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View
        style={[
          styles.preview,
          mine ? styles.previewMine : styles.previewTheirs,
        ]}
      >
        <BoldText
          fontSize={15}
          color={mine ? colors.pureWhite : colors.black}
          numberOfLines={4}
        >
          {preview}
        </BoldText>
      </View>

      <View style={styles.actions}>
        {actions
          .filter((action) => action.show)
          .map((action) => {
            const Icon = action.icon;
            const tint = colors.white;
            return (
              <Pressable
                key={action.key}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                onPress={() => onAction(action.key)}
                style={({ pressed }) => [
                  styles.action,
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <MediumText fontSize={16} color={tint}>
                  {action.label}
                </MediumText>
                <Icon size={18} color={tint} />
              </Pressable>
            );
          })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 12 },
  reactions: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    padding: 6,
  },
  reaction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  reactionActive: { backgroundColor: colors.primaryFaded },
  preview: {
    borderRadius: radius.xl,
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxWidth: "88%",
  },
  previewMine: { alignSelf: "flex-end", backgroundColor: colors.bubbleMine },
  previewTheirs: { alignSelf: "flex-start", backgroundColor: colors.pureWhite },
  actions: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});

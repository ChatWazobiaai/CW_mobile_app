import { Check, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { Avatar, BoldText, Button, IconButton, MediumText, RegularText, Sheet } from "@/components/ui";
import { useToast } from "@/providers/ToastProvider";
import { useAppSelector } from "@/store/hooks";
import { colors } from "@/theme";
import type { Conversation } from "@/types/shared";

/** A message goes to at most this many chats at once. */
export const MAX_FORWARD = 20;

/** A chat I have, or someone in my contacts on ChatWazobia with no chat yet. */
export type ForwardTarget = { kind: "chat"; conversation: Conversation } | { kind: "contact"; userId: string; name: string };

interface ForwardSheetProps {
  visible: boolean;
  onClose: () => void;
  onSend: (targets: ForwardTarget[]) => void;
  /** The chat the message is in. */
  excludeId?: string;
}

/** Bottom sheet to pick up to 20 people: my chats, most recent first, then contacts on ChatWazobia. */
export function ForwardSheet({ visible, onClose, onSend, excludeId }: ForwardSheetProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const items = useAppSelector((state) => state.conversations.items);
  const contacts = useAppSelector((state) => state.contacts.items);
  const myId = useAppSelector((state) => state.user.user?._id ?? null);
  const [chosen, setChosen] = useState<string[]>([]);
  useEffect(() => {
    if (!visible) setChosen([]);
  }, [visible]);

  type Row = { key: string; name: string; image: string | null | undefined; target: ForwardTarget } | { key: string; heading: string };
  const rows = useMemo(() => {
    const chats = items
      .filter((item) => item.messagesArrayID !== excludeId)
      .sort((a, b) => new Date(b.lastMessage?.createdAt ?? 0).getTime() - new Date(a.lastMessage?.createdAt ?? 0).getTime());
    // People I already chat with one-to-one show once, under Chats.
    const inChats = new Set(chats.filter((item) => !item.group).map((item) => item.peer._id));
    const seen = new Set<string>();
    const people = contacts
      .filter((contact) => {
        const id = contact.contactUserId;
        if (!id || id === myId || inChats.has(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .sort((a, b) => a.contactName.localeCompare(b.contactName));
    const list: Row[] = [];
    if (chats.length) list.push({ key: "h:chats", heading: t("chat.forwardChats") });
    for (const item of chats)
      list.push({ key: item.messagesArrayID, name: item.peer.name, image: item.peer.profilePictureUrl, target: { kind: "chat", conversation: item } });
    if (people.length) list.push({ key: "h:contacts", heading: t("chat.forwardContacts") });
    for (const contact of people)
      list.push({
        key: `u:${contact.contactUserId}`,
        name: contact.contactName,
        image: contact.contactImage,
        target: { kind: "contact", userId: contact.contactUserId!, name: contact.contactName },
      });
    return list;
  }, [contacts, excludeId, items, myId, t]);

  const toggle = (id: string) => {
    if (chosen.includes(id)) setChosen(chosen.filter((entry) => entry !== id));
    else if (chosen.length >= MAX_FORWARD) toast.show(t("chat.forwardLimit", { count: MAX_FORWARD }), "info");
    else setChosen([...chosen, id]);
  };

  return (
    <Sheet visible={visible} onClose={onClose} closeLabel={t("common.close")} scrollable style={styles.sheet}>
      <View style={styles.header}>
        <View style={styles.title}>
          <BoldText fontSize={18}>{t("chat.forwardTo")}</BoldText>
          <RegularText fontSize={13} color={colors.gray}>
            {t("chat.forwardHint", { count: MAX_FORWARD })}
          </RegularText>
        </View>
        <IconButton label={t("common.close")} onPress={onClose} size={36}>
          <X size={18} color={colors.white} />
        </IconButton>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.key}
        showsVerticalScrollIndicator={false}
        style={styles.list}
        ListEmptyComponent={
          <RegularText fontSize={14} color={colors.gray} style={styles.empty}>
            {t("chat.forwardEmpty")}
          </RegularText>
        }
        renderItem={({ item }) => {
          if ("heading" in item) {
            return (
              <MediumText fontSize={12} color={colors.gray} style={styles.heading}>
                {item.heading.toUpperCase()}
              </MediumText>
            );
          }
          const on = chosen.includes(item.key);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={item.name}
              onPress={() => toggle(item.key)}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Avatar uri={item.image ?? null} name={item.name} size={42} />
              <MediumText fontSize={16} numberOfLines={1} style={styles.name}>
                {item.name}
              </MediumText>
              <View style={[styles.tick, on ? styles.tickOn : null]}>{on ? <Check size={14} color={colors.black} /> : null}</View>
            </Pressable>
          );
        }}
      />
      <Button
        title={chosen.length ? t("chat.forwardSend", { count: chosen.length }) : t("chat.forward")}
        disabled={chosen.length === 0}
        onPress={() => onSend(rows.flatMap((row) => ("target" in row && chosen.includes(row.key) ? [row.target] : [])))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { height: "75%" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title: { flex: 1, gap: 2 },
  list: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  name: { flex: 1 },
  heading: { marginTop: 14, marginBottom: 2 },
  empty: { textAlign: "center", marginTop: 40, paddingHorizontal: 20 },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.gray, alignItems: "center", justifyContent: "center" },
  tickOn: { backgroundColor: colors.white, borderColor: colors.white },
});

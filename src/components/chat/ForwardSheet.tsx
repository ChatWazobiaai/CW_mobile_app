import { X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import {
  Avatar,
  BoldText,
  IconButton,
  MediumText,
  Sheet,
} from "@/components/ui";
import { useAppSelector } from "@/store/hooks";
import { colors } from "@/theme";
import type { Conversation } from "@/types/shared";

interface ForwardSheetProps {
  visible: boolean;
  onClose: () => void;
  onPick: (conversation: Conversation) => void;
}

/** Bottom sheet listing conversations to forward a message to. */
export function ForwardSheet({ visible, onClose, onPick }: ForwardSheetProps) {
  const { t } = useTranslation();
  const conversations = useAppSelector((state) => state.conversations.items);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel={t("common.close")}
      scrollable
      style={styles.sheet}
    >
      <View style={styles.header}>
        <BoldText fontSize={18}>{t("chat.forwardTo")}</BoldText>
        <IconButton label={t("common.close")} onPress={onClose} size={36}>
          <X size={18} color={colors.white} />
        </IconButton>
      </View>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.messagesArrayID}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.peer.name}
            onPress={() => onPick(item)}
            style={({ pressed }) => [
              styles.row,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Avatar
              uri={item.peer.profilePictureUrl}
              name={item.peer.name}
              size={42}
            />
            <MediumText fontSize={16} numberOfLines={1} style={styles.name}>
              {item.peer.name}
            </MediumText>
          </Pressable>
        )}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { height: "70%" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  name: { flex: 1 },
});

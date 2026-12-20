import { EllipsisVertical } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { MediumText, RegularText, Sheet } from '@/components/ui';
import { colors } from '@/theme';

import { CALL_REACTIONS, sendCallReaction } from './CallReactions';

export interface CallMenuItem {
  key: string;
  label: string;
  hint?: string;
  Icon: LucideIcon;
  /** Drawn as switched on (for example, sharing the screen right now). */
  on?: boolean;
  onPress: () => void;
}

/**
 * The call's extra tools behind one three-dot button: a row of quick reactions, then each tool
 * (share screen, switch camera, add people…) in a bottom sheet.
 */
export function CallMenu({ callId, group, items, style }: { callId: string | null; group: boolean; items: CallMenuItem[]; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={t('calls.moreTools')} hitSlop={6} onPress={() => setOpen(true)} style={[styles.button, style]}>
        <EllipsisVertical size={20} color={colors.white} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} closeLabel={t('common.close')}>
        {callId ? (
          <>
            <MediumText fontSize={13} color={colors.gray}>
              {t('calls.react')}
            </MediumText>
            <View style={styles.reactions}>
              {CALL_REACTIONS.map((emoji) => (
                <Pressable
                  key={emoji}
                  accessibilityRole="button"
                  accessibilityLabel={emoji}
                  onPress={() => {
                    setOpen(false);
                    sendCallReaction(callId, group, emoji);
                  }}
                  style={({ pressed }) => [styles.reaction, pressed ? styles.pressed : null]}
                >
                  <Text style={styles.emoji} allowFontScaling={false}>
                    {emoji}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
        {items.map(({ key, label, hint, Icon, on, onPress }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: Boolean(on) }}
            onPress={() => {
              setOpen(false);
              onPress();
            }}
            style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
          >
            <View style={[styles.icon, on ? styles.iconOn : null]}>
              <Icon size={20} color={on ? colors.black : colors.white} />
            </View>
            <View style={styles.text}>
              <MediumText fontSize={16}>{label}</MediumText>
              {hint ? (
                <RegularText fontSize={13} color={colors.gray}>
                  {hint}
                </RegularText>
              ) : null}
            </View>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#000000CC', alignItems: 'center', justifyContent: 'center' },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 8, marginBottom: 12 },
  reaction: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 30 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: colors.pureWhite },
  text: { flex: 1, gap: 2 },
  pressed: { opacity: 0.6 },
});

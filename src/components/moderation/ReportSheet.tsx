import { Check, Flag } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Sheet, TextField } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { api } from '@/services/api';
import { codeOf } from '@/store/helpers';
import { colors, radius } from '@/theme';
import type { ReportReason } from '@/types/shared';

const REASONS: ReportReason[] = ['spam', 'scam', 'harassment', 'hate', 'inappropriate', 'impersonation', 'other'];

export interface ReportTarget {
  /** A person, or the sender of `messageId`. */
  userId?: string;
  /** Set when flagging one message. */
  messageId?: string;
  /** Set when reporting a whole group. */
  groupId?: string;
  name: string;
}

interface ReportSheetProps {
  target: ReportTarget | null;
  onClose: () => void;
  /** After a report is sent, for example to offer blocking. */
  onReported?: (target: ReportTarget) => void;
}

/** Report a person, or flag a message as spam or abuse, with a reason and an optional note. */
export function ReportSheet({ target, onClose, onReported }: ReportSheetProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason>('spam');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!target) return;
    setReason('spam');
    setNote('');
  }, [target]);

  const send = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const about = target.messageId ? { messageId: target.messageId } : target.groupId ? { groupId: target.groupId } : { userId: target.userId };
      await api.report({ ...about, reason, ...(note.trim() ? { note: note.trim() } : {}) });
      toast.show(target.messageId ? t('report.messageDone') : t('report.userDone', { name: target.name }), 'success');
      const done = target;
      onClose();
      onReported?.(done);
    } catch (error) {
      toast.showError(codeOf(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={target !== null} onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.body}>
        <BoldText fontSize={18}>{target?.messageId ? t('report.messageTitle') : t('report.userTitle', { name: target?.name ?? '' })}</BoldText>
        <RegularText fontSize={13} color={colors.gray}>
          {t('report.explain')}
        </RegularText>
        <View style={styles.reasons} accessibilityRole="radiogroup">
          {REASONS.map((item) => {
            const on = item === reason;
            return (
              <Pressable
                key={item}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setReason(item)}
                style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? 0.7 : 1 }]}
              >
                {on ? <Check size={14} color={colors.black} /> : null}
                <MediumText fontSize={14} color={on ? colors.black : colors.white}>
                  {t(`report.reason.${item}`)}
                </MediumText>
              </Pressable>
            );
          })}
        </View>
        <TextField label={t('report.note')} value={note} onChangeText={setNote} maxLength={500} multiline />
        <Button variant="danger" icon={<Flag size={18} color={colors.white} />} title={t('report.send')} loading={busy} onPress={() => void send()} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.pureWhite },
});

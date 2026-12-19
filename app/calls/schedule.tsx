import { useRouter } from '@/hooks/useRouter';
import { CalendarClock, Phone, Video } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ContactPicker } from '@/components/ContactPicker';
import { DateTimePicker } from '@/components/schedule/DateTimePicker';
import { Avatar, BoldText, Button, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useSchedule } from '@/providers/ScheduleProvider';
import { useToast } from '@/providers/ToastProvider';
import { toApiError } from '@/services/api';
import { colors, fontFamily, radius, inputLetterSpacing } from '@/theme';
import type { CallType, ContactEntry } from '@/types/shared';
import { formatScheduleTime } from '@/utils/time';

export default function ScheduleCallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { schedule } = useSchedule();
  const [contact, setContact] = useState<ContactEntry | null>(null);
  const [type, setType] = useState<CallType>('audio');
  const [slot, setSlot] = useState<Date | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // A time picked long ago on this screen may have passed since.
  const chosen = slot && slot.getTime() > Date.now() ? slot : null;

  const save = async () => {
    if (!contact || !chosen) return;
    setSaving(true);
    try {
      await schedule({
        type,
        at: chosen.toISOString(),
        note: note.trim() || undefined,
        contactName: contact.contactName,
        contactPhone: contact.phoneNumber,
        inviteeId: contact.contactUserId,
      });
      toast.show(t('schedule.saved', { when: formatScheduleTime(chosen) }), 'success');
      router.back();
    } catch (error) {
      toast.show(toApiError(error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!contact) {
    return (
      <Screen>
        <ScreenHeader title={t('schedule.title')} subtitle={t('schedule.pickContact')} />
        <ContactPicker showInvites pickAll recentFirst onPick={setContact} emptyText={t('schedule.noContacts')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title={t('schedule.title')} onBack={() => setContact(null)} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.person}>
          <Avatar uri={contact.contactImage} name={contact.contactName} size={52} />
          <View style={styles.flex}>
            <BoldText fontSize={18} numberOfLines={1}>
              {contact.contactName}
            </BoldText>
            <RegularText fontSize={13} color={colors.gray} numberOfLines={2}>
              {contact.contactUserId ? t('schedule.bothReminded') : t('schedule.onlyYouReminded')}
            </RegularText>
          </View>
        </View>

        <MediumText fontSize={13} color={colors.gray} style={styles.label}>
          {t('schedule.callType').toUpperCase()}
        </MediumText>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: type === 'audio' }}
            onPress={() => setType('audio')}
            style={[styles.type, type === 'audio' ? styles.chipActive : null]}
          >
            <Phone size={18} color={type === 'audio' ? colors.black : colors.white} />
            <MediumText fontSize={15} color={type === 'audio' ? colors.black : colors.white}>
              {t('calls.newVoice')}
            </MediumText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: type === 'video' }}
            onPress={() => setType('video')}
            style={[styles.type, type === 'video' ? styles.chipActive : null]}
          >
            <Video size={18} color={type === 'video' ? colors.black : colors.white} />
            <MediumText fontSize={15} color={type === 'video' ? colors.black : colors.white}>
              {t('calls.newVideo')}
            </MediumText>
          </Pressable>
        </View>

        <MediumText fontSize={13} color={colors.gray} style={styles.label}>
          {t('schedule.when').toUpperCase()}
        </MediumText>
        <DateTimePicker value={chosen} onChange={setSlot} />

        <MediumText fontSize={13} color={colors.gray} style={styles.label}>
          {t('schedule.note').toUpperCase()}
        </MediumText>
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={200}
          placeholder={t('schedule.notePlaceholder')}
          placeholderTextColor={colors.gray}
          style={styles.note}
        />
      </ScrollView>

      <Button
        title={chosen ? t('schedule.saveAt', { when: formatScheduleTime(chosen) }) : t('schedule.chooseTime')}
        variant="primary"
        icon={<CalendarClock size={18} color={colors.black} />}
        disabled={!chosen}
        loading={saving}
        onPress={() => void save()}
        style={styles.save}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingBottom: 24 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  label: { marginTop: 22, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10 },
  type: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.pureWhite, borderColor: colors.pureWhite },
  note: {
    minHeight: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.white,
    paddingHorizontal: 16,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    letterSpacing: inputLetterSpacing,
  },
  save: { marginBottom: 8 },
});

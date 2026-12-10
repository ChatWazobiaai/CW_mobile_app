import Slider from '@react-native-community/slider';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { FloatingMenu } from '@/components/chat/FloatingMenu';
import { BoldText, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  FLOATING_SIZE_MAX,
  FLOATING_SIZE_MIN,
  setFloatingButtonSize,
  setShowFloatingButton,
} from '@/store/slices/preferencesSlice';
import { colors, radius } from '@/theme';

const noop = () => undefined;

/** "Preference Size": controls how large the floating chat control is drawn. */
export default function FloatingButtonScreen() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const size = useAppSelector((state) => state.preferences.floatingButtonSize);
  const visible = useAppSelector((state) => state.preferences.showFloatingButton);

  const labels = {
    voiceCall: t('chat.voiceCall'),
    videoCall: t('chat.videoCall'),
    speaker: t('chat.hearLast'),
    camera: t('chat.sendPhoto'),
    open: t('chat.openMenu'),
    close: t('chat.closeMenu'),
  };

  return (
    <Screen>
      <ScreenHeader title={t('chat.preferences')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <BoldText fontSize={20}>{t('settings.preferenceSize')}</BoldText>
          <RegularText fontSize={14} color={colors.gray}>
            {t('settings.controlSize')}
          </RegularText>
          <Slider
            accessibilityLabel={t('settings.preferenceSize')}
            style={styles.slider}
            minimumValue={FLOATING_SIZE_MIN}
            maximumValue={FLOATING_SIZE_MAX}
            step={1}
            value={size}
            onValueChange={(value) => dispatch(setFloatingButtonSize(Math.round(value)))}
            minimumTrackTintColor={colors.primary}
            maximumTrackTintColor={colors.gray65}
            thumbTintColor={colors.primary}
          />
          <View style={styles.scale}>
            {Array.from({ length: FLOATING_SIZE_MAX - FLOATING_SIZE_MIN + 1 }, (_, index) => (
              <MediumText key={index} fontSize={14} color={index === size ? colors.primary : colors.gray}>
                {index}
              </MediumText>
            ))}
          </View>
        </View>

        <View style={[styles.card, styles.switchRow]}>
          <MediumText fontSize={16} style={styles.switchText}>
            {t('settings.showFloatingButton')}
          </MediumText>
          <Switch
            value={visible}
            onValueChange={(value) => {
              dispatch(setShowFloatingButton(value));
            }}
            trackColor={{ true: colors.switchOn, false: colors.gray65 }}
                ios_backgroundColor={colors.gray65}
            thumbColor={colors.pureWhite}
          />
        </View>

        <View style={[styles.card, styles.preview]}>
          <MediumText fontSize={13} color={colors.gray} style={styles.previewLabel}>
            {t('settings.preview').toUpperCase()}
          </MediumText>
          <View style={{ opacity: visible ? 1 : 0.3 }}>
            <FloatingMenu size={size} labels={labels} onAction={noop} />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingVertical: 12 },
  card: { backgroundColor: colors.card, borderRadius: radius.xl, padding: 18, gap: 8 },
  slider: { width: '100%', height: 44, marginTop: 8 },
  scale: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  switchText: { flex: 1, paddingRight: 12 },
  preview: { alignItems: 'center', minHeight: 320, justifyContent: 'center', paddingTop: 44 },
  previewLabel: { position: 'absolute', top: 16, left: 18, letterSpacing: 0.6 },
});

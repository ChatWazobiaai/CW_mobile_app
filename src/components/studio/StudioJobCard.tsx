import { Sparkles } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { MediumText, ProgressBar, RegularText } from '@/components/ui';
import { colors, radius } from '@/theme';
import type { StudioJob } from '@/types/shared';

/** Typical seconds the AI takes to draw; used to pace the bar, which never claims to be done early. */
const PACE_SECONDS = { generate: 20, edit: 28 } as const;

/**
 * How far along a job probably is. The server only reports stages, so drawing is shown as a
 * curve that moves quickly at first and slows towards 88%, never reaching the end on its own.
 */
function estimate(job: StudioJob, now: number): number {
  if (job.stage === 'saving') return 0.94;
  const elapsed = Math.max(0, (now - new Date(job.startedAt).getTime()) / 1000);
  return 0.06 + 0.82 * (1 - Math.exp(-elapsed / PACE_SECONDS[job.kind]));
}

export function StudioJobCard({ job }: { job: StudioJob }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const progress = estimate(job, now);

  const seconds = Math.max(0, Math.round((now - new Date(job.startedAt).getTime()) / 1000));
  const stage = job.stage === 'saving' ? t('studio.stageSaving') : t('studio.stagePainting');

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Sparkles size={16} color={colors.black} />
        </View>
        <View style={styles.flex}>
          <MediumText fontSize={14} numberOfLines={1}>
            {stage}
          </MediumText>
          <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
            {job.prompt}
          </RegularText>
        </View>
        <View style={styles.numbers}>
          <MediumText fontSize={14}>{`${Math.round(progress * 100)}%`}</MediumText>
          <RegularText fontSize={12} color={colors.gray}>
            {t('studio.elapsed', { seconds })}
          </RegularText>
        </View>
      </View>
      <ProgressBar progress={progress} height={8} trackColor={colors.cardStrong} accessibilityLabel={stage} />
      <RegularText fontSize={12} color={colors.gray}>
        {t('studio.backgroundHint')}
      </RegularText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, gap: 2 },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numbers: { alignItems: 'flex-end', gap: 2 },
});

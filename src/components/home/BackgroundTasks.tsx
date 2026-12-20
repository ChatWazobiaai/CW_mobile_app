import { ImageIcon, UploadCloud } from 'lucide-react-native';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { Glass, MediumText, RegularText } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { useStudioJobs } from '@/providers/StudioJobsProvider';
import { activeUploads, subscribeUploadProgress } from '@/services/uploads';
import { colors, radius } from '@/theme';

/** A Studio picture usually takes about this long; the bar is an estimate until it is saved. */
const PICTURE_MS = 40_000;

let uploadsSnapshot = activeUploads();
let uploadsSignature = '';
function readUploads() {
  const now = activeUploads();
  const signature = now.map((entry) => `${entry.key}:${entry.progress.toFixed(2)}`).join('|');
  if (signature !== uploadsSignature) {
    uploadsSignature = signature;
    uploadsSnapshot = now;
  }
  return uploadsSnapshot;
}

interface Task {
  key: string;
  icon: 'picture' | 'upload';
  title: string;
  description: string;
  progress: number;
  onPress?: () => void;
}

function Bar({ progress }: { progress: number }) {
  const [width] = useState(() => new Animated.Value(progress));
  useEffect(() => {
    Animated.timing(width, { toValue: progress, duration: 400, useNativeDriver: false }).start();
  }, [progress, width]);
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, { width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

/** What is still running in the background (pictures being made, files being sent), shown on Home. */
export function BackgroundTasks() {
  const { t } = useTranslation();
  const router = useRouter();
  const { jobs } = useStudioJobs();
  const uploads = useSyncExternalStore(subscribeUploadProgress, readUploads);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (jobs.length === 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [jobs.length]);

  const tasks: Task[] = [
    ...jobs.map((job) => ({
      key: job._id,
      icon: 'picture' as const,
      title: t(job.kind === 'edit' ? 'home.taskEditing' : 'home.taskPicture'),
      description: job.prompt,
      progress: job.stage === 'saving' ? 0.92 : Math.min(0.88, Math.max(0.04, (now - Date.parse(job.startedAt)) / PICTURE_MS)),
      onPress: () => router.push('/studio'),
    })),
    ...uploads.map((upload) => ({
      key: upload.key,
      icon: 'upload' as const,
      title: t('home.taskUpload'),
      description: t('home.taskUploadHint', { percent: Math.round(upload.progress * 100) }),
      progress: upload.progress,
    })),
  ];
  if (tasks.length === 0) return null;
  const shown = tasks.slice(0, 2);

  return (
    <View style={styles.list}>
      {shown.map((task) => (
        <Pressable key={task.key} accessibilityRole={task.onPress ? 'button' : 'progressbar'} accessibilityValue={{ min: 0, max: 100, now: Math.round(task.progress * 100) }} disabled={!task.onPress} onPress={task.onPress}>
          <Glass tone="dark" style={styles.card}>
            <View style={styles.icon}>
              {task.icon === 'picture' ? <ImageIcon size={16} color={colors.white} /> : <UploadCloud size={16} color={colors.white} />}
            </View>
            <View style={styles.text}>
              <View style={styles.titleRow}>
                <MediumText fontSize={13} color={colors.white} numberOfLines={1} style={styles.text}>
                  {task.title}
                </MediumText>
                <MediumText fontSize={12} color={colors.gray}>
                  {Math.round(task.progress * 100)}%
                </MediumText>
              </View>
              <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
                {task.description}
              </RegularText>
              <Bar progress={task.progress} />
            </View>
          </Glass>
        </Pressable>
      ))}
      {tasks.length > shown.length ? (
        <RegularText fontSize={12} color={colors.gray} center>
          {t('home.taskMore', { count: tasks.length - shown.length })}
        </RegularText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6, marginTop: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, padding: 10 },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF1A', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { height: 4, borderRadius: 2, backgroundColor: '#FFFFFF26', overflow: 'hidden', marginTop: 4 },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.pureWhite },
});

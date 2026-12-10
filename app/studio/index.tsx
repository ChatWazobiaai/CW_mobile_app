import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ImagePlus, Lightbulb, Share2, Sparkles, Trash2, UserRound, X } from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { StudioJobCard } from '@/components/studio/StudioJobCard';
import { BoldText, Button, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { usePickImage, type PickedImage } from '@/hooks/usePickImage';
import { useDialog } from '@/providers/DialogProvider';
import { useStudioJobs } from '@/providers/StudioJobsProvider';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setStudioWelcomeSeen } from '@/store/slices/preferencesSlice';
import { updateProfile } from '@/store/slices/userSlice';
import { colors, fontFamily, radius, inputLetterSpacing } from '@/theme';
import type { Creation } from '@/types/shared';

type Category = 'all' | 'cultural' | 'igbo' | 'yoruba';

const CATEGORIES: { key: Category; label: string }[] = [
  { key: 'all', label: 'studio.tabAll' },
  { key: 'cultural', label: 'studio.tabCultural' },
  { key: 'igbo', label: 'studio.tabIgbo' },
  { key: 'yoruba', label: 'studio.tabYoruba' },
];

const INSPIRATION: { category: Exclude<Category, 'all'>; key: string }[] = [
  { category: 'cultural', key: 'studio.inspoCultural1' },
  { category: 'igbo', key: 'studio.inspoIgbo1' },
  { category: 'yoruba', key: 'studio.inspoYoruba1' },
  { category: 'cultural', key: 'studio.inspoCultural2' },
  { category: 'igbo', key: 'studio.inspoIgbo2' },
  { category: 'yoruba', key: 'studio.inspoYoruba2' },
];

export default function StudioScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const dialog = useDialog();
  const dispatch = useAppDispatch();
  const pickImage = usePickImage();
  const { width } = useWindowDimensions();
  const hydrated = useAppSelector((state) => state.preferences.hydrated);
  const welcomeSeen = useAppSelector((state) => state.preferences.studioWelcomeSeen);

  const [category, setCategory] = useState<Category>('all');
  const [prompt, setPrompt] = useState('');
  const [reference, setReference] = useState<PickedImage | null>(null);
  const [creations, setCreations] = useState<Creation[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [selected, setSelected] = useState<Creation | null>(null);
  const [working, setWorking] = useState<'profile' | 'share' | null>(null);
  const studio = useStudioJobs();
  const { quota, jobs } = studio;
  const outOfImages = quota !== null && quota.remaining === 0;

  // Pictures finishing while the Studio is open appear here and open at once.
  useEffect(
    () =>
      studio.onCreation((creation) => {
        setCreations((current) => [creation, ...current.filter((item) => item._id !== creation._id)]);
        setSelected(creation);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [studio.onCreation],
  );

  useFocusEffect(
    useCallback(() => {
      studio.setWatching(true);
      return () => studio.setWatching(false);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [studio.setWatching]),
  );

  const load = useCallback(async () => {
    try {
      const [list, today] = await Promise.all([api.getCreations(), api.getStudioQuota()]);
      setCreations(list);
      studio.setQuota(today);
    } catch (error) {
      toast.showError(toApiError(error).code);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const ideas = useMemo(
    () => INSPIRATION.filter((idea) => category === 'all' || idea.category === category),
    [category],
  );

  const generate = async () => {
    const text = prompt.trim();
    if (outOfImages) {
      toast.show(t('studio.quotaDone', { limit: quota.limit }), 'error');
      return;
    }
    if (!reference && text.length < 3) {
      toast.show(t('studio.promptTooShort'), 'error');
      return;
    }
    setStarting(true);
    // The server makes the picture in the background; this only waits for it to accept the job.
    const started = await studio.start(text, reference?.file);
    setStarting(false);
    if (started) {
      setPrompt('');
      setReference(null);
    }
  };

  const setAsProfile = async (creation: Creation) => {
    setWorking('profile');
    const result = await dispatch(updateProfile({ profilePictureUrl: creation.url }));
    setWorking(null);
    if (updateProfile.fulfilled.match(result)) toast.show(t('studio.profileUpdated'), 'success');
    else toast.showError(result.payload);
  };

  const share = async (creation: Creation) => {
    setWorking('share');
    try {
      if (!(await Sharing.isAvailableAsync())) {
        toast.show(t('studio.sharingUnavailable'), 'error');
        return;
      }
      const folder = new Directory(Paths.cache, 'studio');
      if (!folder.exists) folder.create({ intermediates: true });
      const target = new File(folder, `chatwazobia-${creation._id}.png`);
      const file = target.exists ? target : await File.downloadFileAsync(creation.url, target);
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: t('studio.share') });
    } catch (error) {
      toast.showError(toApiError(error).code);
    } finally {
      setWorking(null);
    }
  };

  const confirmDelete = (creation: Creation) => {
    dialog.confirm({
      title: t('common.delete'),
      message: t('studio.deleteConfirm'),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        api
          .deleteCreation(creation._id)
          .then(() => {
            setCreations((current) => current.filter((item) => item._id !== creation._id));
            setSelected(null);
          })
          .catch((error: unknown) => toast.showError(toApiError(error).code));
      },
    });
  };

  const tile = (width - 32 - 10) / 2;

  return (
    <Screen>
      <ScreenHeader title={t('studio.title')} />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={styles.promptCard}>
            <TextInput
              allowFontScaling={false}
              value={prompt}
              onChangeText={setPrompt}
              placeholder={t('studio.promptPlaceholder')}
              placeholderTextColor={colors.gray}
              selectionColor={colors.primary}
              multiline
              maxLength={1000}
              style={styles.prompt}
            />
            {reference ? (
              <View style={styles.reference}>
                <Image source={{ uri: reference.file.uri }} style={styles.referenceImage} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('studio.removeImage')}
                  hitSlop={8}
                  onPress={() => setReference(null)}
                  style={styles.referenceRemove}
                >
                  <X size={14} color={colors.pureWhite} />
                </Pressable>
              </View>
            ) : null}
            <View style={styles.promptActions}>
              <Button
                compact
                variant="outline"
                title={t('studio.pickImage')}
                icon={<ImagePlus size={18} color={colors.white} />}
                onPress={() => void pickImage({ source: 'library' }).then((picked) => picked && setReference(picked))}
                style={styles.flex}
              />
              <Button
                compact
                variant="primary"
                title={t('studio.generate')}
                icon={<Sparkles size={18} color={colors.black} />}
                onPress={() => void generate()}
                loading={starting}
                disabled={outOfImages}
                style={styles.flex}
              />
            </View>
            {quota ? (
              <RegularText fontSize={12} color={colors.gray} center>
                {outOfImages
                  ? t('studio.quotaDone', { limit: quota.limit })
                  : t('studio.quotaLeft', { remaining: quota.remaining, limit: quota.limit })}
              </RegularText>
            ) : null}
          </View>

          {jobs.length > 0 ? (
            <View style={styles.jobs}>
              {jobs.map((job) => (
                <StudioJobCard key={job._id} job={job} />
              ))}
            </View>
          ) : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {CATEGORIES.map((item) => {
              const active = item.key === category;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setCategory(item.key)}
                  style={[styles.tab, active ? styles.tabActive : null]}
                >
                  <MediumText fontSize={14} color={active ? colors.black : colors.white}>
                    {t(item.label)}
                  </MediumText>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.sectionTitle}>
            <Lightbulb size={18} color={colors.primary} />
            <BoldText fontSize={18}>{t('studio.inspiration')}</BoldText>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ideas}>
            {ideas.map((idea) => (
              <Pressable
                key={idea.key}
                accessibilityRole="button"
                accessibilityLabel={t('studio.usePrompt')}
                onPress={() => setPrompt(t(idea.key))}
                style={styles.idea}
              >
                <RegularText fontSize={14} numberOfLines={4}>
                  {t(idea.key)}
                </RegularText>
                <MediumText fontSize={13} color={colors.primary}>
                  {t('studio.usePrompt')}
                </MediumText>
              </Pressable>
            ))}
          </ScrollView>

          <BoldText fontSize={18} style={styles.creationsTitle}>
            {t('studio.myCreations')}
          </BoldText>
          {loading ? (
            <View style={styles.loader}>
              <ProgressBar style={{ width: 120, alignSelf: 'center' }} accessibilityLabel={t('common.loading')} />
            </View>
          ) : creations.length === 0 ? (
            <View style={styles.empty}>
              <RegularText fontSize={14} color={colors.gray} center>
                {t('studio.empty')}
              </RegularText>
            </View>
          ) : (
            <View style={styles.grid}>
              {creations.map((creation) => (
                <Pressable
                  key={creation._id}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={creation.prompt}
                  onPress={() => setSelected(creation)}
                >
                  <Image source={{ uri: creation.url }} style={[styles.tile, { width: tile, height: tile }]} />
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Sheet visible={hydrated && !welcomeSeen} closeLabel={t('common.close')}>
        <View style={styles.welcomeIcon}>
          <Sparkles size={30} color={colors.black} />
        </View>
        <BoldText fontSize={22} center>
          {t('studio.welcomeTitle')}
        </BoldText>
        <RegularText fontSize={15} color={colors.gray} center>
          {t('studio.welcomeBody')}
        </RegularText>
        <Button variant="primary" title={t('studio.start')} onPress={() => dispatch(setStudioWelcomeSeen())} />
      </Sheet>

      <Sheet visible={selected !== null} onClose={() => setSelected(null)} closeLabel={t('common.close')}>
        {selected ? (
          <>
            <Image source={{ uri: selected.url }} style={styles.result} resizeMode="cover" />
            {selected.prompt ? (
              <RegularText fontSize={13} color={colors.gray} numberOfLines={3}>
                {selected.prompt}
              </RegularText>
            ) : null}
            <Button
              compact
              variant="primary"
              title={t('studio.setProfile')}
              icon={<UserRound size={18} color={colors.black} />}
              loading={working === 'profile'}
              onPress={() => void setAsProfile(selected)}
            />
            <View style={styles.resultActions}>
              <Button
                compact
                variant="outline"
                title={t('studio.share')}
                icon={<Share2 size={18} color={colors.white} />}
                loading={working === 'share'}
                onPress={() => void share(selected)}
                style={styles.flex}
              />
              <Button
                compact
                variant="outline"
                title={t('common.delete')}
                icon={<Trash2 size={18} color={colors.white} />}
                onPress={() => confirmDelete(selected)}
                style={styles.flex}
              />
            </View>
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  jobs: { gap: 10 },
  flex: { flex: 1 },
  content: { paddingBottom: 32, gap: 14 },
  promptCard: { backgroundColor: colors.card, borderRadius: radius.xl, padding: 14, gap: 12 },
  prompt: {
    minHeight: 90,
    maxHeight: 160,
    color: colors.white,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    fontStyle: 'normal',
    letterSpacing: inputLetterSpacing,
    textAlignVertical: 'top',
  },
  reference: { alignSelf: 'flex-start' },
  referenceImage: { width: 72, height: 72, borderRadius: radius.md },
  referenceRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.pureWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptActions: { flexDirection: 'row', gap: 10 },
  tabs: { gap: 8, paddingVertical: 4 },
  tab: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.card },
  tabActive: { backgroundColor: colors.primary },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  ideas: { gap: 10 },
  idea: {
    width: 230,
    minHeight: 130,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  creationsTitle: { marginTop: 6 },
  loader: { marginVertical: 30 },
  empty: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 28 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { borderRadius: radius.lg, backgroundColor: colors.surfaceAlt },
  welcomeIcon: {
    alignSelf: 'center',
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  result: { width: '100%', aspectRatio: 1, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt },
  resultActions: { flexDirection: 'row', gap: 10 },
});

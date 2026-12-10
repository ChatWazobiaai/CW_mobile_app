import { useFocusEffect } from 'expo-router';
import { ArrowDownWideNarrow, Database, FileText, HardDrive, Image as ImageIcon, Lock, Trash2, Users } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BoldText, Button, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { formatBytes, scanStorage, type StorageCategory, type StorageItem } from '@/services/storageInventory';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { contactsCleared } from '@/store/slices/contactsSlice';
import { colors, radius } from '@/theme';

type Filter = 'all' | StorageCategory;
type Sort = 'largest' | 'smallest' | 'newest';

const FILTERS: Filter[] = ['all', 'cache', 'media', 'contacts', 'data'];
const SORTS: Sort[] = ['largest', 'smallest', 'newest'];
/** Shades of grey for the breakdown bar (the app is monochrome). */
const SHADES: Record<StorageCategory, string> = { cache: '#FFFFFF', media: '#BDBDBD', contacts: '#7A7A7A', data: '#4A4A4A' };
const ICONS = { cache: HardDrive, media: ImageIcon, contacts: Users, data: Database } as const;

/** What the app keeps on this phone, with sizes, and ways to free space. */
export default function StorageScreen() {
  const { t } = useTranslation();
  const dialog = useDialog();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const contacts = useAppSelector((state) => state.contacts.items);
  const [items, setItems] = useState<StorageItem[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('largest');
  const [busy, setBusy] = useState(false);

  const scan = useCallback(async () => {
    const json = JSON.stringify(contacts);
    setItems(await scanStorage({ count: contacts.length, bytes: json.length, clear: () => dispatch(contactsCleared()) }));
  }, [contacts, dispatch]);

  useFocusEffect(
    useCallback(() => {
      void scan();
    }, [scan]),
  );

  const totals = useMemo(() => {
    const byCategory: Record<StorageCategory, number> = { cache: 0, media: 0, contacts: 0, data: 0 };
    for (const item of items ?? []) byCategory[item.category] += item.size;
    return { byCategory, total: Object.values(byCategory).reduce((sum, size) => sum + size, 0) };
  }, [items]);

  const shown = useMemo(() => {
    const list = (items ?? []).filter((item) => filter === 'all' || item.category === filter);
    return list.sort((a, b) =>
      sort === 'largest' ? b.size - a.size : sort === 'smallest' ? a.size - b.size : (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0),
    );
  }, [filter, items, sort]);

  const bulk = shown.filter((item) => item.deletable && item.bulk);
  const bulkSize = bulk.reduce((sum, item) => sum + item.size, 0);

  const removeOne = (item: StorageItem) => {
    const run = async () => {
      try {
        await item.remove();
        // Update the numbers straight away, then re-read the disk.
        setItems((current) => current?.filter((entry) => entry.id !== item.id) ?? null);
        void scan();
      } catch {
        toast.show(t('storage.deleteFailed'), 'error');
      }
    };
    // Settings and progress change how the app behaves, so ask first.
    if (!item.bulk) {
      dialog.confirm({
        title: t('storage.deleteOneTitle', { name: t(item.labelKey, item.labelValues ?? {}) }),
        message: t('storage.deleteSettingMessage'),
        confirmLabel: t('storage.delete'),
        onConfirm: () => void run(),
      });
      return;
    }
    void run();
  };

  const clearAll = () =>
    dialog.confirm({
      title: t('storage.clearAllTitle'),
      message: t('storage.clearAllMessage', { count: bulk.length, size: formatBytes(bulkSize) }),
      confirmLabel: t('storage.clearAll'),
      onConfirm: () => {
        void (async () => {
          setBusy(true);
          const ids = new Set<string>();
          for (const item of bulk) {
            try {
              await item.remove();
              ids.add(item.id);
            } catch {
              // Keep going; whatever failed stays listed.
            }
          }
          setItems((current) => current?.filter((entry) => !ids.has(entry.id)) ?? null);
          setBusy(false);
          toast.show(t('storage.cleared', { size: formatBytes(bulkSize) }), 'success');
          void scan();
        })();
      },
    });

  const header = (
    <View style={styles.header}>
      <View style={styles.totalCard}>
        <MediumText fontSize={13} color={colors.gray}>
          {t('storage.totalUsed')}
        </MediumText>
        <BoldText fontSize={34}>{formatBytes(totals.total)}</BoldText>
        <View style={styles.bar}>
          {(Object.keys(SHADES) as StorageCategory[]).map((key) =>
            totals.byCategory[key] > 0 ? (
              <View key={key} style={{ flex: totals.byCategory[key], backgroundColor: SHADES[key] }} />
            ) : null,
          )}
        </View>
        <View style={styles.legend}>
          {(Object.keys(SHADES) as StorageCategory[]).map((key) => (
            <View key={key} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: SHADES[key] }]} />
              <RegularText fontSize={12} color={colors.gray}>
                {t(`storage.category.${key}`)} · {formatBytes(totals.byCategory[key])}
              </RegularText>
            </View>
          ))}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FILTERS.map((key) => {
          const on = key === filter;
          return (
            <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setFilter(key)} style={[styles.chip, on ? styles.chipOn : null]}>
              <MediumText fontSize={13} color={on ? colors.black : colors.white}>
                {t(`storage.filter.${key}`)}
              </MediumText>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('storage.sortBy', { order: t(`storage.sort.${sort}`) })}
          onPress={() => setSort(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length]!)}
          style={styles.sort}
        >
          <ArrowDownWideNarrow size={16} color={colors.white} />
          <MediumText fontSize={13}>{t(`storage.sort.${sort}`)}</MediumText>
        </Pressable>
        <RegularText fontSize={13} color={colors.gray}>
          {t('storage.itemCount', { count: shown.length })}
        </RegularText>
      </View>
    </View>
  );

  return (
    <Screen>
      <ScreenHeader title={t('storage.title')} />
      {items === null ? (
        <View style={styles.center}>
          <ProgressBar style={{ width: 120 }} accessibilityLabel={t('common.loading')} />
        </View>
      ) : (
        <>
          <FlatList
            data={shown}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={header}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={<EmptyState icon={<HardDrive size={30} color={colors.white} />} title={t('storage.empty')} message={t('storage.emptyHint')} />}
            renderItem={({ item }) => {
              const Icon = ICONS[item.category] ?? FileText;
              return (
                <View style={styles.row}>
                  {item.previewUri ? (
                    <Image source={{ uri: item.previewUri }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumb}>
                      <Icon size={18} color={colors.white} />
                    </View>
                  )}
                  <View style={styles.flex}>
                    <MediumText fontSize={15} numberOfLines={1}>
                      {t(item.labelKey, item.labelValues ?? {})}
                    </MediumText>
                    <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
                      {formatBytes(item.size)} · {item.detail}
                    </RegularText>
                  </View>
                  {item.deletable ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('storage.deleteItem', { name: t(item.labelKey, item.labelValues ?? {}) })}
                      hitSlop={8}
                      onPress={() => removeOne(item)}
                      style={({ pressed }) => [styles.delete, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Trash2 size={18} color={colors.white} />
                    </Pressable>
                  ) : (
                    <View accessible accessibilityLabel={t('storage.protected')} style={styles.delete}>
                      <Lock size={16} color={colors.gray} />
                    </View>
                  )}
                </View>
              );
            }}
          />
          <Button
            variant="danger"
            title={bulk.length > 0 ? t('storage.clearAllSize', { size: formatBytes(bulkSize) }) : t('storage.clearAll')}
            icon={<Trash2 size={18} color={colors.white} />}
            disabled={bulk.length === 0}
            loading={busy}
            onPress={clearAll}
            style={styles.clear}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingBottom: 20, gap: 6, flexGrow: 1 },
  header: { gap: 14, marginBottom: 8 },
  totalCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 8 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#FFFFFF12' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  chips: { gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.white },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  thumb: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  delete: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  clear: { marginBottom: 12 },
});

import { ChevronDown, ChevronUp, PlayCircle } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { GuideGlyph } from '@/components/guide/GuideGlyph';
import { BoldText, MediumText, RegularText, Screen, ScreenHeader, SearchField } from '@/components/ui';
import { guideFor } from '@/content/guide';
import { useRouter } from '@/hooks/useRouter';
import { colors, radius } from '@/theme';

type Tab = 'overview' | 'manual' | 'faq';

/** Help: what the app is (How it works), how to use each part (manual), and answers (FAQs). */
export default function HelpScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const guide = guideFor(i18n.language);
  const [tab, setTab] = useState<Tab>('overview');
  const [query, setQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [openStep, setOpenStep] = useState<number | null>(0);

  const needle = query.trim().toLowerCase();
  const faqs = guide.faqs
    .map((faq, index) => ({ ...faq, index }))
    .filter((faq) => !needle || faq.q.toLowerCase().includes(needle) || faq.a.toLowerCase().includes(needle));

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: t('help.howItWorks') },
    { key: 'manual', label: t('help.manual') },
    { key: 'faq', label: t('help.faqs') },
  ];

  return (
    <Screen edges={['top']}>
      <ScreenHeader title={t('help.title')} />
      <View style={styles.tabs}>
        {tabs.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === item.key }}
            onPress={() => setTab(item.key)}
            style={[styles.tab, tab === item.key ? styles.tabOn : null]}
          >
            <MediumText fontSize={14} color={tab === item.key ? colors.black : colors.white}>
              {item.label}
            </MediumText>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {tab === 'overview' ? (
          <>
            <RegularText fontSize={16} color={colors.white} style={styles.lead}>
              {guide.overview}
            </RegularText>
            <Pressable accessibilityRole="button" onPress={() => router.push('/guide')} style={styles.play}>
              <PlayCircle size={20} color={colors.black} />
              <MediumText fontSize={15} color={colors.black}>
                {t('help.playGuide')}
              </MediumText>
            </Pressable>
            {guide.features.map((feature) => (
              <View key={feature.title} style={[styles.card, styles.row]}>
                <View style={styles.glyph}>
                  <GuideGlyph icon={feature.icon} size={18} color={colors.white} />
                </View>
                <View style={styles.cardText}>
                  <BoldText fontSize={15}>{feature.title}</BoldText>
                  <RegularText fontSize={14} color={colors.gray}>
                    {feature.body}
                  </RegularText>
                </View>
              </View>
            ))}
          </>
        ) : null}

        {tab === 'manual'
          ? guide.features.map((feature, index) => {
              const open = openStep === index;
              return (
                <View key={feature.title} style={styles.card}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() => setOpenStep(open ? null : index)}
                    style={styles.head}
                  >
                    <View style={styles.glyph}>
                      <GuideGlyph icon={feature.icon} size={18} color={colors.white} />
                    </View>
                    <BoldText fontSize={15} style={styles.cardText}>
                      {feature.title}
                    </BoldText>
                    {open ? <ChevronUp size={18} color={colors.gray} /> : <ChevronDown size={18} color={colors.gray} />}
                  </Pressable>
                  {open ? (
                    <View style={styles.steps}>
                      {feature.steps.map((step, number) => (
                        <View key={step} style={styles.step}>
                          <View style={styles.number}>
                            <BoldText fontSize={12} color={colors.black}>
                              {number + 1}
                            </BoldText>
                          </View>
                          <RegularText fontSize={14} color={colors.white} style={styles.cardText}>
                            {step}
                          </RegularText>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })
          : null}

        {tab === 'faq' ? (
          <>
            <SearchField value={query} onChangeText={setQuery} placeholder={t('help.searchFaqs')} clearLabel={t('chats.clearSearch')} />
            {faqs.length === 0 ? (
              <RegularText fontSize={14} color={colors.gray} center style={styles.lead}>
                {t('help.noFaqs')}
              </RegularText>
            ) : null}
            {faqs.map((faq) => {
              const open = openFaq === faq.index || needle.length > 0;
              return (
                <View key={faq.q} style={styles.card}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() => setOpenFaq(openFaq === faq.index ? null : faq.index)}
                    style={styles.head}
                  >
                    <MediumText fontSize={15} style={styles.cardText}>
                      {faq.q}
                    </MediumText>
                    {open ? <ChevronUp size={18} color={colors.gray} /> : <ChevronDown size={18} color={colors.gray} />}
                  </Pressable>
                  {open ? (
                    <RegularText fontSize={14} color={colors.gray} style={styles.answer}>
                      {faq.a}
                    </RegularText>
                  ) : null}
                </View>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.card },
  tabOn: { backgroundColor: colors.pureWhite },
  body: { padding: 16, gap: 10, paddingBottom: 48 },
  lead: { marginBottom: 4 },
  play: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.pureWhite,
    borderRadius: radius.pill,
    paddingVertical: 12,
    marginBottom: 6,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, gap: 10, flexDirection: 'column' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  glyph: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, flexShrink: 1 },
  steps: { gap: 10, paddingLeft: 4 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  number: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  answer: { lineHeight: 20 },
});

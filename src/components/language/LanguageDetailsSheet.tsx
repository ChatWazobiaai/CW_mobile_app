import { BookOpen, MapPin, Sparkles, Star, Users } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Sheet } from '@/components/ui';
import { currentLanguage } from '@/i18n';
import { api } from '@/services/api';
import { colors, radius } from '@/theme';
import type { LanguageDetails, LanguageOption } from '@/types/shared';

interface Props {
  language: LanguageOption | null;
  favourite: boolean;
  onToggleFavourite: () => void;
  onClose: () => void;
}

type Loaded = { code: string; attempt: number; details: LanguageDetails | null };

/** Where a language is spoken, where it comes from, how it lives today, and its best-known people. */
export function LanguageDetailsSheet({ language, favourite, onToggleFavourite, onClose }: Props) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const code = language?.code ?? null;

  useEffect(() => {
    if (!code) return;
    let live = true;
    api
      .languageDetails(code, currentLanguage())
      .then((details) => live && setLoaded({ code, attempt, details }))
      .catch(() => live && setLoaded({ code, attempt, details: null }));
    return () => {
      live = false;
    };
  }, [attempt, code]);

  const current = loaded && loaded.code === code && loaded.attempt === attempt ? loaded : null;
  const details = current?.details ?? null;

  return (
    <Sheet visible={language !== null} onClose={onClose} closeLabel={t('common.close')} scrollable>
      {language ? (
        <ScrollView style={{ maxHeight: height * 0.7 }} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.head}>
            <View style={styles.flex}>
              <BoldText fontSize={24} numberOfLines={2}>
                {language.nativeName}
              </BoldText>
              {language.nativeName !== language.name ? (
                <RegularText fontSize={14} color={colors.gray}>
                  {language.name}
                </RegularText>
              ) : null}
            </View>
            <Button
              title={t(favourite ? 'settings.unfavouriteShort' : 'settings.favouriteShort')}
              variant="outline"
              compact
              icon={<Star size={16} color={colors.white} fill={favourite ? colors.white : 'transparent'} />}
              onPress={onToggleFavourite}
              style={styles.star}
            />
          </View>

          {!current ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.white} />
              <RegularText fontSize={13} color={colors.gray}>
                {t('settings.detailsLoading')}
              </RegularText>
            </View>
          ) : !details ? (
            <View style={styles.loading}>
              <RegularText fontSize={14} color={colors.gray} style={styles.center}>
                {t('settings.detailsFailed')}
              </RegularText>
              <Button title={t('common.retry')} variant="outline"
              compact onPress={() => setAttempt((value) => value + 1)} />
            </View>
          ) : (
            <>
              {details.places.length > 0 ? (
                <Section icon={<MapPin size={16} color={colors.white} />} title={t('settings.spokenIn')}>
                  <View style={styles.chips}>
                    {details.places.map((place) => (
                      <View key={place} style={styles.chip}>
                        <RegularText fontSize={13}>{place}</RegularText>
                      </View>
                    ))}
                  </View>
                  {details.speakers ? (
                    <RegularText fontSize={13} color={colors.gray}>
                      {t('settings.speakers', { number: details.speakers })}
                    </RegularText>
                  ) : null}
                </Section>
              ) : null}
              {details.origin ? (
                <Section icon={<BookOpen size={16} color={colors.white} />} title={t('settings.languageOrigin')}>
                  <RegularText fontSize={15} style={styles.para}>
                    {details.origin}
                  </RegularText>
                </Section>
              ) : null}
              {details.today ? (
                <Section icon={<Sparkles size={16} color={colors.white} />} title={t('settings.languageToday')}>
                  <RegularText fontSize={15} style={styles.para}>
                    {details.today}
                  </RegularText>
                </Section>
              ) : null}
              {details.people.length > 0 ? (
                <Section icon={<Users size={16} color={colors.white} />} title={t('settings.languagePeople')}>
                  {details.people.map((person, index) => (
                    <View key={person.name} style={styles.person}>
                      <View style={styles.rank}>
                        <MediumText fontSize={13} color={colors.black}>
                          {index + 1}
                        </MediumText>
                      </View>
                      <View style={styles.flex}>
                        <MediumText fontSize={15}>{person.name}</MediumText>
                        {person.note ? (
                          <RegularText fontSize={13} color={colors.gray}>
                            {person.note}
                          </RegularText>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </Section>
              ) : null}
              <RegularText fontSize={11} color={colors.gray} style={styles.center}>
                {t('settings.detailsNote')}
              </RegularText>
            </>
          )}
        </ScrollView>
      ) : null}
    </Sheet>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        {icon}
        <MediumText fontSize={14} color={colors.gray}>
          {title}
        </MediumText>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 18, paddingBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  star: { paddingHorizontal: 14 },
  loading: { alignItems: 'center', gap: 12, paddingVertical: 32 },
  center: { textAlign: 'center' },
  section: { gap: 10, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.cardStrong },
  para: { lineHeight: 22 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rank: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
});

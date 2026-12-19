import { useRouter } from '@/hooks/useRouter';
import { Bike, Bus, ChevronsUp, Footprints, Gem, Languages, Magnet, Trophy } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { DanfoCover } from '@/games/danfo/Cover';
import type { Ride } from '@/games/danfo/engine';
import { updateProgress, useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { colors, radius } from '@/theme';

const POWERS = [
  { key: 'magnet', Icon: Magnet },
  { key: 'double', Icon: ChevronsUp },
  { key: 'boost', Icon: Bike },
  { key: 'sneakers', Icon: Footprints },
] as const;

export default function DanfoStartScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const progress = useGameProgress();
  const danfo = progress?.danfo;
  const [ride, setRide] = useState<Ride>('foot');
  const savedRide = danfo?.ride;
  useEffect(() => {
    if (savedRide) setRide(savedRide);
  }, [savedRide]);
  const choose = (next: Ride) => {
    setRide(next);
    void updateProgress((saved) => ({ ...saved, danfo: { ...saved.danfo, ride: next } }));
  };

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('danfo.title')} subtitle={t('danfo.subtitle')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.cover}>
          <DanfoCover width={width - 32} height={180} />
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Trophy size={18} color={gameColors.gold} />
            <BoldText fontSize={18}>{(danfo?.best ?? 0).toLocaleString()}</BoldText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('danfo.bestLabel')}
            </RegularText>
          </View>
          <View style={styles.stat}>
            <View style={styles.cowrie} />
            <BoldText fontSize={18}>{danfo?.cowries ?? 0}</BoldText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('danfo.cowries')}
            </RegularText>
          </View>
          <View style={styles.stat}>
            <Gem size={18} color={gameColors.green} />
            <BoldText fontSize={18}>{danfo?.gems ?? 0}</BoldText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('danfo.gems')}
            </RegularText>
          </View>
        </View>

        <View style={styles.rides}>
          {(['foot', 'danfo'] as const).map((option) => {
            const on = ride === option;
            const Icon = option === 'foot' ? Footprints : Bus;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => choose(option)}
                style={[styles.ride, on ? styles.rideOn : null]}
              >
                <Icon size={26} color={on ? colors.black : gameColors.gold} />
                <BoldText fontSize={15} color={on ? colors.black : colors.white}>
                  {t(`danfo.ride.${option}`)}
                </BoldText>
                <RegularText fontSize={12} color={on ? colors.black : colors.gray} style={styles.center}>
                  {t(`danfo.rideHow.${option}`)}
                </RegularText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.panel}>
          <BoldText fontSize={17}>{t('danfo.howTitle')}</BoldText>
          <RegularText fontSize={14} color={colors.grayLight}>
            {t(ride === 'danfo' ? 'danfo.howDrive' : 'danfo.how')}
          </RegularText>
          <View style={styles.row}>
            <Languages size={18} color={gameColors.gold} />
            <RegularText fontSize={14} color={colors.grayLight} style={styles.flex}>
              {t('danfo.orbHow')}
            </RegularText>
          </View>
          {POWERS.filter(({ key }) => ride === 'foot' || key !== 'sneakers').map(({ key, Icon }) => (
            <View key={key} style={styles.row}>
              <Icon size={18} color={gameColors.gold} />
              <RegularText fontSize={14} color={colors.grayLight} style={styles.flex}>
                <MediumText fontSize={14}>{t(ride === 'danfo' && key === 'boost' ? 'danfo.power.nitro' : `danfo.power.${key}`)}</MediumText> ·{' '}
                {t(ride === 'danfo' && key === 'boost' ? 'danfo.powerHow.nitro' : `danfo.powerHow.${key}`)}
              </RegularText>
            </View>
          ))}
        </View>

        <Button title={t('danfo.start')} onPress={() => router.push({ pathname: '/games/danfo-run/run', params: { ride } })} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  rides: { flexDirection: 'row', gap: 10 },
  ride: { flex: 1, alignItems: 'center', gap: 6, padding: 14, borderRadius: radius.xl, backgroundColor: gameColors.panel, borderWidth: 1, borderColor: gameColors.panelEdge },
  rideOn: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  body: { gap: 14, paddingBottom: 32 },
  cover: { borderRadius: radius.xl, overflow: 'hidden' },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 12, borderRadius: radius.lg, backgroundColor: gameColors.panel, borderWidth: 1, borderColor: gameColors.panelEdge },
  cowrie: { width: 13, height: 18, borderRadius: 7, backgroundColor: '#FBF3E0', borderWidth: 1, borderColor: '#C9A66B' },
  panel: { gap: 10, padding: 16, borderRadius: radius.xl, backgroundColor: gameColors.panel, borderWidth: 1, borderColor: gameColors.panelEdge },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

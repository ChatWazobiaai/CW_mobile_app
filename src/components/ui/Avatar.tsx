import { useRouter } from '@/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { CachedImage } from './CachedImage';
import { BoldText } from './Text';

interface AvatarProps {
  uri?: string | null;
  name?: string;
  size?: number;
  online?: boolean;
  /** Whose photo this is: given, tapping the photo opens their profile. */
  userId?: string | null;
}

const fallback = require('../../../assets/images/calls/user.png');

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + second).toUpperCase();
}

export function Avatar({ userId, ...props }: AvatarProps) {
  const router = useRouter();
  const { t } = useTranslation();
  if (!userId) return <AvatarImage {...props} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.viewProfile', { name: props.name ?? '' })}
      hitSlop={4}
      onPress={() => router.push({ pathname: '/user/[id]', params: { id: userId } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <AvatarImage {...props} />
    </Pressable>
  );
}

function AvatarImage({ uri, name = '', size = 48, online }: Omit<AvatarProps, 'userId'>) {
  const initials = initialsOf(name);
  const isPhone = /^[+\d\s()-]+$/.test(name.trim());
  return (
    <View style={{ width: size, height: size }}>
      {uri ? (
        <CachedImage uri={uri} style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]} />
      ) : initials && !isPhone ? (
        <View style={[styles.initials, { width: size, height: size, borderRadius: size / 2 }]}>
          <BoldText fontSize={size * 0.36} color={colors.white}>
            {initials}
          </BoldText>
        </View>
      ) : (
        <Image source={fallback} style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]} />
      )}
      {online ? (
        <View
          style={[
            styles.dot,
            { width: size * 0.26, height: size * 0.26, borderRadius: size * 0.13, right: 0, bottom: 0 },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: colors.surfaceRaised },
  initials: { backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.black },
});

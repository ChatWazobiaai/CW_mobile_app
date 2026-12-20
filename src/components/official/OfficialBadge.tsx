import { BadgeCheck } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';

const logo = require('../../../assets/images/icon.png');

/** The green check that marks the official ChatWazobia AI account. */
export const VERIFIED_GREEN = '#25C26E';

export function VerifiedCheck({ size = 16, label }: { size?: number; label?: string }) {
  return <BadgeCheck size={size} color="#000000" fill={VERIFIED_GREEN} accessibilityLabel={label} />;
}

/** The app's logo as the official account's profile photo. */
export function OfficialAvatar({ size = 52 }: { size?: number }) {
  return (
    <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image source={logo} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { overflow: 'hidden', backgroundColor: '#000000' },
});

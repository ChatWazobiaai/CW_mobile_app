import { Camera } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { Avatar } from './Avatar';
import { MediumText } from './Text';

interface AvatarPickerProps {
  uri: string | null;
  name: string;
  label: string;
  busy?: boolean;
  onPress: () => void;
}

export function AvatarPicker({ uri, name, label, busy = false, onPress }: AvatarPickerProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={busy} style={styles.wrap}>
      <View>
        <Avatar uri={uri} name={name} size={104} />
        <View style={styles.badge}>
          {busy ? <ActivityIndicator size="small" color={colors.black} /> : <Camera size={18} color={colors.black} />}
        </View>
      </View>
      <MediumText fontSize={14} color={colors.primary}>
        {label}
      </MediumText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10, alignSelf: 'center' },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import { Coins, EyeOff, Gamepad2, Languages, Mic, Phone, ShieldCheck, Sparkles, Users, Volume2 } from 'lucide-react-native';

import type { GuideIcon } from '@/content/guide';

const MAP = {
  translate: Languages,
  voice: Mic,
  speak: Volume2,
  sabi: Sparkles,
  call: Phone,
  group: Users,
  hidden: EyeOff,
  shield: ShieldCheck,
  games: Gamepad2,
  credits: Coins,
} as const;

export function GuideGlyph({ icon, size, color }: { icon: GuideIcon; size: number; color: string }) {
  const Icon = MAP[icon];
  return <Icon size={size} color={color} />;
}

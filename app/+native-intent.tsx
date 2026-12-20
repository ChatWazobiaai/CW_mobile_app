import { appPathOf } from '@/utils/appLinks';

/**
 * Website links open the matching screen: https://www.chatwazobiaai.com/open/chat/<id> becomes
 * /chat/<id>. Links without /open (such as /chat/<id>) already match a screen.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  // The development build opens its own links; leave those alone.
  if (path.includes("expo-development-client")) return path;
  return appPathOf(path);
}

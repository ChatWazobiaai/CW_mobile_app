/**
 * Website links open the matching screen: https://www.chatwazobiaai.com/open/chat/<id> becomes
 * /chat/<id>. Links without /open (such as /chat/<id>) already match a screen.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  // The development build opens its own links; leave those alone.
  if (path.includes("expo-development-client")) return path;
  // Drop the scheme and host: "https://site/chat/1" and "chatwazobia://chat/1" both become "/chat/1".
  const route = path.replace(/^https?:\/\/[^/]+/i, '').replace(/^chatwazobia:\/\//i, '/');
  const clean = route.replace(/^\/+/, '/').replace(/^\/open(?=[/?#]|$)/, '');
  return clean === '' || clean.startsWith('?') ? `/${clean}` : clean;
}

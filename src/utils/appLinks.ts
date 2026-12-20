/**
 * Website links that are really app screens: https://www.chatwazobiaai.com/open/join/<code>
 * becomes /join/<code>. Links without /open (such as /chat/<id>) already match a screen.
 */
export function appPathOf(path: string): string {
  // Drop the scheme and host: "https://site/chat/1" and "chatwazobia://chat/1" both become "/chat/1".
  const route = path.replace(/^https?:\/\/[^/]+/i, '').replace(/^chatwazobia:\/\//i, '/');
  const clean = route.replace(/^\/+/, '/').replace(/^\/open(?=[/?#]|$)/, '');
  return clean === '' || clean.startsWith('?') ? `/${clean}` : clean;
}

const OWN_HOST = /^https?:\/\/(www\.)?chatwazobiaai\.com(?=[/?#]|$)/i;
const APP_PATHS = /^\/(open|chat|user|p|games)(?=[/?#]|$)/i;

/** The app screen for one of our own links (as the Android and iPhone apps open them), or null. */
export function inAppRouteFor(url: string): string | null {
  if (/^chatwazobia:\/\//i.test(url)) return appPathOf(url);
  if (!OWN_HOST.test(url)) return null;
  const path = url.replace(OWN_HOST, '') || '/';
  return APP_PATHS.test(path) ? appPathOf(path) : null;
}

import type { useRouter } from 'expo-router';
import { Linking } from 'react-native';

import { webViewAvailable } from '@/components/browser/webView';
import { inAppRouteFor } from '@/utils/appLinks';

/** ChatWazobia links open their screen; other web links open inside ChatWazobia; other kinds (mail, phone) go to their apps. */
export function openLink(router: ReturnType<typeof useRouter>, url: string, title?: string): void {
  // Our own links (group invites, chats, profiles) open their screen here, not a web page.
  const route = inAppRouteFor(url);
  if (route) {
    router.push(route as never);
    return;
  }
  if (!/^https?:\/\//i.test(url)) {
    void Linking.openURL(url).catch(() => undefined);
    return;
  }
  // Until the app is rebuilt with the web view, fall back to the phone's browser.
  if (!webViewAvailable()) {
    void Linking.openURL(url).catch(() => undefined);
    return;
  }
  router.push({ pathname: '/browser', params: { url, ...(title ? { title } : {}) } });
}

const URL_PATTERN = /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/gi;

/** Web links found in a piece of text, in order, without repeats. */
export function linksIn(text: string): string[] {
  return [...new Set(text.match(URL_PATTERN) ?? [])];
}

/** Splits text into plain parts and links, for underlining the links. */
export function splitLinks(text: string): { text: string; url: string | null }[] {
  const parts: { text: string; url: string | null }[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start), url: null });
    parts.push({ text: match[0], url: match[0] });
    last = start + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), url: null });
  return parts;
}

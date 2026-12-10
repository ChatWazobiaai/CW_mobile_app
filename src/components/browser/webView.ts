import type { ComponentType, RefAttributes } from 'react';
import { UIManager } from 'react-native';
import type { WebView as WebViewClass, WebViewProps } from 'react-native-webview';

export type WebViewComponent = ComponentType<WebViewProps & RefAttributes<WebViewClass>>;

type WebViewModule = typeof import('react-native-webview');
let loaded: WebViewModule | null | undefined;

/** The web view, or null in an app built before it was added. */
export function loadWebView(): WebViewComponent | null {
  if (loaded === undefined) {
    // Its native part must be in this build, or rendering it would crash.
    const nativeReady = Boolean(UIManager.getViewManagerConfig?.('RNCWebView'));
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      loaded = nativeReady ? (require('react-native-webview') as WebViewModule) : null;
    } catch {
      loaded = null;
    }
  }
  return loaded ? (loaded.WebView as unknown as WebViewComponent) : null;
}

export const webViewAvailable = () => loadWebView() !== null;

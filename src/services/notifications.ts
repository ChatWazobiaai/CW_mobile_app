import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo';
import type * as DeviceModule from 'expo-device';
import type * as NotificationsModule from 'expo-notifications';
import { Platform } from 'react-native';

import type { PushData } from '@/types/shared';

import { stopNativeRinging } from './incomingCall';
import { api } from './api';

/**
 * The notification modules are native code. A build made before they were added lacks them, so
 * they are loaded only when present: such a build runs normally, just without push.
 */
const nativeReady =
  Boolean(requireOptionalNativeModule('ExpoDevice')) &&
  Boolean(requireOptionalNativeModule('ExpoNotificationPresenter')) &&
  Boolean(requireOptionalNativeModule('ExpoPushTokenManager'));
/* eslint-disable @typescript-eslint/no-require-imports -- loaded only when the native side exists */
const Notifications: typeof NotificationsModule | null = nativeReady ? require('expo-notifications') : null;
const Device: typeof DeviceModule | null = nativeReady ? require('expo-device') : null;
/* eslint-enable @typescript-eslint/no-require-imports */

/** The conversation open on screen, so its own messages do not also pop up as banners. */
let visibleConversation: string | null = null;
let registeredToken: string | null = null;

export function setVisibleConversation(groupId: string | null): void {
  visibleConversation = groupId;
}

export function pushDataOf(raw: unknown): PushData | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  switch (data.kind) {
    case 'message':
      return typeof data.groupId === 'string' ? { kind: 'message', groupId: data.groupId } : null;
    case 'call':
    case 'missedCall':
      return typeof data.callId === 'string' ? { kind: data.kind, callId: data.callId } : null;
    case 'groupCall':
      return typeof data.callId === 'string' && typeof data.groupId === 'string'
        ? { kind: 'groupCall', callId: data.callId, groupId: data.groupId }
        : null;
    case 'scheduledCall':
      return typeof data.scheduledCallId === 'string' ? { kind: 'scheduledCall', scheduledCallId: data.scheduledCallId } : null;
    case 'announcement':
      return { kind: 'announcement', ...(typeof data.route === 'string' ? { route: data.route } : {}) };
    case 'warning':
      return { kind: 'warning' };
    default:
      return null;
  }
}

/**
 * How a notification that arrives while the app is open is shown. The server normally skips the
 * push when the app is on screen, but one can slip through as the app comes to the front.
 */
Notifications?.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = pushDataOf(notification.request.content.data);
    // The call screen already rings, and an open chat already shows its messages.
    const hidden = data?.kind === 'call' || data?.kind === 'groupCall' || (data?.kind === 'message' && data.groupId === visibleConversation);
    return {
      shouldShowBanner: !hidden,
      shouldShowList: !hidden,
      shouldPlaySound: !hidden,
      shouldSetBadge: false,
    };
  },
});

/** Android needs its channels before the first notification; each can be tuned in system settings. */
async function createChannels(Notifications: typeof NotificationsModule): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('messages', {
    name: 'Messages',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 180, 120, 180],
  });
  await Notifications.setNotificationChannelAsync('calls', {
    name: 'Calls',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 800, 600, 800, 600, 800],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: false,
  });
  await Notifications.setNotificationChannelAsync('reminders', {
    name: 'Call reminders',
    importance: Notifications.AndroidImportance.HIGH,
  });
  // Team news and game invites: people can quiet this one alone in system settings.
  await Notifications.setNotificationChannelAsync('updates', {
    name: 'News and games',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/**
 * Asks for permission (once), creates the channels and tells the server where to send pushes.
 * Returns false where push cannot work, such as a simulator or a refused permission.
 */
export async function registerForPush(): Promise<boolean> {
  if (!Notifications || !Device) return false;
  try {
    await createChannels(Notifications);
    // The iOS simulator can't receive pushes; Android emulators with Google Play services can.
    if (!Device.isDevice && Platform.OS === 'ios') return false;
    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted && current.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;
    const projectId =
      (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (token !== registeredToken) {
      await api.registerPushToken(token, Platform.OS === 'ios' ? 'ios' : 'android');
      registeredToken = token;
    }
    return true;
  } catch {
    // No push service in this build (for example, Android without Firebase set up): in-app alerts still work.
    return false;
  }
}

/** This phone's push address, asked of the system when the app hasn't registered it since it started. */
async function devicePushToken(): Promise<string | null> {
  if (registeredToken) return registeredToken;
  if (!Notifications || !Device) return null;
  try {
    if (!Device.isDevice && Platform.OS === 'ios') return null;
    if (!(await Notifications.getPermissionsAsync()).granted) return null;
    const projectId =
      (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;
    return (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
  } catch {
    return null;
  }
}

/** The server already dropped this phone's token (account deleted, session gone): register afresh at the next sign-in. */
export function forgetPushToken(): void {
  registeredToken = null;
}

/**
 * Stops pushes to this phone; called before signing out. Returns the token so the sign-out
 * request can remove it too, in case this request doesn't get through.
 */
export async function unregisterForPush(): Promise<string | null> {
  const token = await devicePushToken();
  registeredToken = null;
  if (!token) return null;
  await api.removePushToken(token).catch(() => undefined);
  return token;
}

/** Removes notifications about a call once it is answered, declined or over. */
export async function dismissCallNotifications(callId: string): Promise<void> {
  stopNativeRinging(callId);
  if (!Notifications) return;
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      presented
        .filter((item) => {
          const data = pushDataOf(item.request.content.data);
          return data?.kind === 'call' && data.callId === callId;
        })
        .map((item) => Notifications.dismissNotificationAsync(item.request.identifier)),
    );
  } catch {
    // Nothing to tidy up.
  }
}

/** Clears a conversation's notifications once it is opened. */
export async function dismissConversationNotifications(groupId: string): Promise<void> {
  if (!Notifications) return;
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      presented
        .filter((item) => {
          const data = pushDataOf(item.request.content.data);
          return data?.kind === 'message' && data.groupId === groupId;
        })
        .map((item) => Notifications.dismissNotificationAsync(item.request.identifier)),
    );
  } catch {
    // Nothing to tidy up.
  }
}

export interface NotificationTap {
  /** Unique per notification, so one tap is handled once. */
  identifier: string;
  data: PushData | null;
}

const tapOf = (response: NotificationsModule.NotificationResponse): NotificationTap => ({
  identifier: response.notification.request.identifier,
  data: pushDataOf(response.notification.request.content.data),
});

/** The tap that launched the app from closed, if any. */
export async function launchTap(): Promise<NotificationTap | null> {
  if (!Notifications) return null;
  const response = await Notifications.getLastNotificationResponseAsync().catch(() => null);
  return response ? tapOf(response) : null;
}

/** Taps on notifications while the app is running. Returns the unsubscribe function. */
export function onNotificationTap(listener: (tap: NotificationTap) => void): () => void {
  if (!Notifications) return () => undefined;
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => listener(tapOf(response)));
  return () => subscription.remove();
}

/**
 * Missed-call pushes that arrive while the app is open. They back up the live connection: if the
 * "call ended" message was lost on a weak network, this still stops the call screen ringing.
 */
export function onMissedCallPush(listener: (callId: string) => void): () => void {
  if (!Notifications) return () => undefined;
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    const data = pushDataOf(notification.request.content.data);
    if (data?.kind === 'missedCall') listener(data.callId);
  });
  return () => subscription.remove();
}

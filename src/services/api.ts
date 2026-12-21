import axios, { AxiosError, type AxiosRequestConfig } from 'axios';

import type { LocalErrorCode } from '@/i18n';
import type {
  AccountWarning,
  ConversationPeer,
  ReportReason,
  AdminOverview,
  AdminPerson,
  AdminPush,
  AdminReport,
  AdminRoute,
  MarketingPlan,
  PlanSlot,
  PushDraft,
  ApiEnvelope,
  CreditBalance,
  AssistantMessage,
  AssistantThread,
  AuthSession,
  CallRecord,
  CaptionToken,
  ContactEntry,
  Conversation,
  Creation,
  DeviceContact,
  IceServer,
  LanguageDetails,
  LanguageOption,
  Message,
  ScheduleCallInput,
  ScheduledCall,
  ScheduledCallInvite,
  GroupInvitation,
  GroupInvitePreview,
  StudioJob,
  StudioQuota,
  User,
  GroupDetail,
  LeaderboardEntry,
  LinkPreview,
  CreditTransfer,
  ProProfile,
  PublicProProfile,
  UserLookup, OfficialMessage, OfficialSettings, OfficialSummary } from '@/types/shared';

import { API_URL, APP_VERSION } from './config';
import { getAccessToken, getRefreshToken, saveSession } from './tokenStorage';
import { announceCreditsExhausted } from './creditEvents';

/** Which Sabi answers on the assistant screen. */
export type SabiPersona = 'aunty' | 'uncle';

export class ApiError extends Error {
  readonly code: LocalErrorCode;
  readonly statusCode: number;

  constructor(code: LocalErrorCode, message: string, statusCode = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
    // REST and socket failures both pass through here, so one place opens the upgrade sheet.
    if (code === 'CREDITS_EXHAUSTED') announceCreditsExhausted();
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof AxiosError) {
    const body = error.response?.data as Partial<ApiEnvelope> | undefined;
    if (body && typeof body === 'object' && body.code) {
      return new ApiError(body.code, body.message ?? error.message, error.response?.status ?? 0);
    }
    if (!error.response) return new ApiError('NETWORK', error.message);
    return new ApiError('UNKNOWN', error.message, error.response.status);
  }
  return new ApiError('UNKNOWN', error instanceof Error ? error.message : 'Unknown error');
}

const client = axios.create({ baseURL: API_URL, timeout: 30_000 });

let onSessionLost: (() => void) | null = null;

/** Called once by the session layer; fires when the refresh token is no longer accepted. */
export function setSessionLostHandler(handler: () => void): void {
  onSessionLost = handler;
}

let refreshing: Promise<AuthSession> | null = null;

/** Rotates the refresh token. Concurrent callers share one request. */
export function refreshSession(): Promise<AuthSession> {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = getRefreshToken();
      if (!refreshToken) throw new ApiError('UNAUTHORIZED', 'No refresh token');
      try {
        const response = await axios.post<ApiEnvelope<AuthSession>>(
          `${API_URL}/api/auth/refresh-token`,
          { refreshToken },
          { timeout: 20_000 },
        );
        const session = response.data.data;
        if (!session) throw new ApiError('UNAUTHORIZED', 'Empty refresh response');
        await saveSession(session);
        return session;
      } catch (error) {
        const apiError = toApiError(error);
        if (apiError.code !== 'NETWORK') onSessionLost?.();
        throw apiError;
      }
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

client.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  config.headers.set('X-App-Version', APP_VERSION);
  return config;
});

type RetriableConfig = AxiosRequestConfig & { _retried?: boolean };

client.interceptors.response.use(undefined, async (error: unknown) => {
  if (error instanceof AxiosError && error.response?.status === 401 && error.config) {
    const original = error.config as RetriableConfig;
    const isAuthRoute = (original.url ?? '').includes('/api/auth/');
    if (!original._retried && !isAuthRoute && getRefreshToken()) {
      original._retried = true;
      await refreshSession();
      return client.request(original);
    }
  }
  throw error;
});

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await client.request<ApiEnvelope<T>>(config);
    return response.data.data as T;
  } catch (error) {
    throw toApiError(error);
  }
}

export interface OtpTicket {
  phoneNumber: string;
  resendInSeconds: number;
  devOtp?: string;
}

export type ProfileUpdate = Partial<
  Pick<User, 'username' | 'profilePictureUrl' | 'language' | 'translationLanguage' | 'autoTranslate' | 'readReceipts' | 'readAloudVoice' | 'promoPushes' | 'pinnedChats' | 'favouriteChats' | 'archivedChats' | 'groupAdds' | 'tapDiscoverable' | 'pinnedCallPeers' | 'favouriteCallPeers' | 'emergencyContacts'>
> & { handle?: string };

export const api = {
  sendOtp: (phoneNumber: string) =>
    request<OtpTicket>({ method: 'POST', url: '/api/auth/send-otp', data: { phoneNumber } }),
  resendOtp: (phoneNumber: string) =>
    request<OtpTicket>({ method: 'POST', url: '/api/auth/resend-otp', data: { phoneNumber } }),
  verifyOtp: (phoneNumber: string, otp: string) =>
    request<AuthSession>({ method: 'POST', url: '/api/auth/verify-otp', data: { phoneNumber, otp } }),
  logout: (refreshToken: string, pushToken?: string | null) =>
    request<null>({ method: 'POST', url: '/api/auth/logout', data: { refreshToken, ...(pushToken ? { pushToken } : {}) } }),
  me: () => request<{ user: User }>({ method: 'GET', url: '/api/auth/me' }).then((data) => data.user),
  /** Sends codes to my current and new phone number or email. */
  startContactChange: (kind: 'phone' | 'email', value: string) =>
    request<{ to: { old: string | null; new: string }; devCodes?: { old: string | null; new: string } }>({ method: 'POST', url: '/api/auth/change/start', data: { kind, value } }),
  confirmContactChange: (codes: { oldCode?: string; newCode: string }) =>
    request<{ user: User }>({ method: 'POST', url: '/api/auth/change/confirm', data: codes }).then((data) => data.user),
  removeEmail: () => request<{ user: User }>({ method: 'DELETE', url: '/api/auth/email' }).then((data) => data.user),
  /** Silences a chat's notifications until a time, or turns them back on with null. */
  muteChat: (messagesArrayID: string, until: string | null) =>
    request<{ user: User }>({ method: 'PUT', url: `/api/messages/chats/${messagesArrayID}/mute`, data: { until } }).then((data) => data.user),
  /** Deletes a chat for me only. */
  /** My hidden chats; the secret phrase is needed when one is set. */
  hiddenChats: (phrase?: string) =>
    request<{ conversations: Conversation[] }>({ method: 'POST', url: '/api/messages/chats/hidden', data: phrase ? { phrase } : {} }).then((data) => data.conversations),
  /** From the chat search: my hidden chats if this text is my phrase, else none. Never counts as a wrong try. */
  probeHiddenChats: (phrase: string) =>
    request<{ conversations: Conversation[] }>({ method: 'POST', url: '/api/messages/chats/hidden', data: { phrase, probe: true } }).then((data) => data.conversations),
  /** Forgot the phrase: removes it and clears every hidden chat for me. */
  resetHiddenPhrase: () =>
    request<{ user: User }>({ method: 'POST', url: '/api/messages/hidden-phrase/reset' }).then((data) => data.user),
  unhideChat: (messagesArrayID: string) =>
    request<{ user: User }>({ method: 'DELETE', url: `/api/messages/chats/${messagesArrayID}/hide` }).then((data) => data.user),
  /** Sets, changes or (null) removes the secret phrase; changing or removing needs the current one. */
  setHiddenPhrase: (phrase: string | null, current?: string) =>
    request<{ user: User }>({ method: 'PUT', url: '/api/messages/hidden-phrase', data: { phrase, ...(current ? { current } : {}) } }).then((data) => data.user),
  /** Takes a chat off my list; its messages stay. */
  hideChat: (messagesArrayID: string) =>
    request<{ user: User }>({ method: 'PUT', url: `/api/messages/chats/${messagesArrayID}/hide` }).then((data) => data.user),
  deleteChat: (messagesArrayID: string) =>
    request<{ user: User }>({ method: 'DELETE', url: `/api/messages/chats/${messagesArrayID}` }).then((data) => data.user),
  updateProfile: (changes: ProfileUpdate) =>
    request<{ user: User }>({ method: 'PUT', url: '/api/auth/update', data: changes }).then((data) => data.user),

  /** The app's texts in an extra language: ready, or still being translated (ask again shortly). */
  appLanguage: (code: string) =>
    request<{ status: 'pending' | 'ready' | 'failed'; version: string; strings?: Record<string, string> }>({ method: 'GET', url: `/api/meta/app-language/${encodeURIComponent(code)}` }),

  languageDetails: (code: string, reader: string) =>
    request<{ details: LanguageDetails }>({ method: 'GET', url: `/api/meta/language-details/${encodeURIComponent(code)}`, params: { reader } }).then(
      (data) => data.details,
    ),

  languages: () =>
    request<{ languages: LanguageOption[] }>({ method: 'GET', url: '/api/meta/languages' }).then(
      (data) => data.languages,
    ),

  getContacts: (userId: string) =>
    request<{ contacts: ContactEntry[] }>({ method: 'GET', url: `/api/contacts/${userId}` }).then(
      (data) => data.contacts,
    ),
  addContact: (contactName: string, phoneNumber: string) =>
    request<{ contacts: ContactEntry[] }>({
      method: 'POST',
      url: '/api/contacts/manual',
      data: { contactName, phoneNumber },
    }).then((data) => data.contacts),
  removeContact: (recordID: string) =>
    request<{ contacts: ContactEntry[] }>({
      method: 'DELETE',
      url: `/api/contacts/manual/${encodeURIComponent(recordID)}`,
    }).then((data) => data.contacts),
  syncContacts: (userId: string, contacts: DeviceContact[]) =>
    request<{ contacts: ContactEntry[] }>({ method: 'POST', url: '/api/contacts', data: { userId, contacts } }).then(
      (data) => data.contacts,
    ),

  getMessages: (messagesArrayID: string, before?: string) =>
    request<{ messages: Message[] }>({
      method: 'GET',
      url: `/api/messages/get-messages/${messagesArrayID}`,
      params: { limit: 50, ...(before ? { before } : {}) },
    }).then((data) => data.messages),
  /** Photos, voice notes or link messages in a conversation, newest first. */
  getShared: (messagesArrayID: string, kind: 'media' | 'voice' | 'links', before?: string) =>
    request<{ messages: Message[] }>({
      method: 'GET',
      url: `/api/messages/shared/${messagesArrayID}`,
      params: { kind, limit: 60, ...(before ? { before } : {}) },
    }).then((data) => data.messages),
  createGroup: (body: { name: string; memberIds: string[]; parentGroupId?: string; description?: string }) =>
    request<{ group: GroupDetail }>({ method: 'POST', url: '/api/groups', data: body }).then((data) => data.group),
  getGroup: (groupId: string) => request<{ group: GroupDetail }>({ method: 'GET', url: `/api/groups/${groupId}` }).then((data) => data.group),
  updateGroup: (groupId: string, body: { name?: string; description?: string; approveMembers?: boolean }) =>
    request<{ group: GroupDetail }>({ method: 'PATCH', url: `/api/groups/${groupId}`, data: body }).then((data) => data.group),
  /** Adds people; with "approve new members" on, a member's picks wait as requests (`requested`). */
  addGroupMembers: (groupId: string, userIds: string[]) =>
    request<{ group: GroupDetail; added: number; requested: number; invited?: number }>({ method: 'POST', url: `/api/groups/${groupId}/members`, data: { userIds } }),
  /** The group's invite link code; `reset` (admins) makes a new one and the old link stops working. */
  groupInviteCode: (groupId: string, reset = false) =>
    request<{ code: string }>({ method: 'POST', url: `/api/groups/${groupId}/link`, data: { reset } }).then((data) => data.code),
  groupInvitePreview: (code: string) =>
    request<{ invite: GroupInvitePreview }>({ method: 'GET', url: `/api/groups/invite/${encodeURIComponent(code)}` }).then((data) => data.invite),
  joinGroupByInvite: (code: string) =>
    request<{ invite: GroupInvitePreview; status: 'joined' | 'requested' }>({ method: 'POST', url: `/api/groups/invite/${encodeURIComponent(code)}/join` }),
  groupInvitations: () =>
    request<{ invitations: GroupInvitation[] }>({ method: 'GET', url: '/api/groups/invitations' }).then((data) => data.invitations),
  answerGroupInvitation: (groupId: string, accept: boolean) =>
    request<{ invite: GroupInvitePreview }>({ method: 'POST', url: `/api/groups/${groupId}/invitation`, data: { accept } }).then((data) => data.invite),
  answerGroupRequest: (groupId: string, userId: string, accept: boolean) =>
    request<{ group: GroupDetail }>({ method: 'POST', url: `/api/groups/${groupId}/requests/${userId}`, data: { accept } }).then((data) => data.group),
  getBlocked: () => request<{ users: ConversationPeer[] }>({ method: 'GET', url: '/api/moderation/blocked' }).then((data) => data.users),
  block: (userId: string) => request<unknown>({ method: 'POST', url: `/api/moderation/blocked/${userId}` }),
  unblock: (userId: string) => request<unknown>({ method: 'DELETE', url: `/api/moderation/blocked/${userId}` }),
  report: (body: { userId?: string; messageId?: string; groupId?: string; reason: ReportReason; note?: string }) =>
    request<unknown>({ method: 'POST', url: '/api/moderation/reports', data: body }),
  getWarnings: () => request<{ warnings: AccountWarning[] }>({ method: 'GET', url: '/api/moderation/warnings' }).then((data) => data.warnings),
  markWarningsRead: () => request<unknown>({ method: 'POST', url: '/api/moderation/warnings/read' }),

  // Admin tools (admins only).
  officialSummary: () => request<OfficialSummary>({ method: 'GET', url: '/api/official' }),
  officialMessages: (before?: string) =>
    request<{ messages: OfficialMessage[] }>({ method: 'GET', url: '/api/official/messages', params: before ? { before } : {} }).then((data) => data.messages),
  officialRead: () => request<null>({ method: 'POST', url: '/api/official/read' }),
  adminOfficial: () => request<OfficialSettings>({ method: 'GET', url: '/api/admin-app/official' }),
  adminSaveOfficial: (body: { public?: boolean; testerIds?: string[] }) => request<OfficialSettings>({ method: 'PUT', url: '/api/admin-app/official', data: body }),
  adminSendOfficial: (text: string) => request<{ message: OfficialMessage; reached: number }>({ method: 'POST', url: '/api/admin-app/official/messages', data: { text } }),
  adminDeleteOfficial: (id: string) => request<null>({ method: 'DELETE', url: `/api/admin-app/official/messages/${id}` }),
  adminOverview: () => request<AdminOverview>({ method: 'GET', url: '/api/admin-app/overview' }),
  adminUsers: (q: string) => request<{ users: AdminPerson[] }>({ method: 'GET', url: '/api/admin-app/users', params: q ? { q } : {} }).then((data) => data.users),
  adminPush: (body: { title: string; body: string; route: AdminRoute; audience: 'all' | 'selected'; userIds?: string[] }) =>
    request<{ reached: number }>({ method: 'POST', url: '/api/admin-app/push', data: body }),
  adminPushes: () => request<{ pushes: AdminPush[] }>({ method: 'GET', url: '/api/admin-app/pushes' }).then((data) => data.pushes),
  adminPlan: () => request<{ plan: MarketingPlan }>({ method: 'GET', url: '/api/admin-app/plan' }).then((data) => data.plan),
  adminSavePlan: (plan: { enabled: boolean; slots: PlanSlot[] }) =>
    request<{ plan: MarketingPlan }>({ method: 'PUT', url: '/api/admin-app/plan', data: plan }).then((data) => data.plan),
  adminDraft: (count: number, theme: string) =>
    request<{ drafts: PushDraft[] }>({ method: 'POST', url: '/api/admin-app/plan/draft', data: { count, theme } }).then((data) => data.drafts),
  adminReports: (status: 'open' | 'reviewed') =>
    request<{ reports: AdminReport[] }>({ method: 'GET', url: '/api/admin-app/reports', params: { status } }).then((data) => data.reports),
  adminHandleReport: (id: string, action: 'dismiss' | 'warn', message?: string) =>
    request<unknown>({ method: 'POST', url: `/api/admin-app/reports/${id}`, data: { action, ...(message ? { message } : {}) } }),
  setGroupRole: (groupId: string, userId: string, role: 'admin' | 'member') =>
    request<{ group: GroupDetail }>({ method: 'PATCH', url: `/api/groups/${groupId}/members/${userId}`, data: { role } }).then((data) => data.group),
  /** Removes a member, or leaves when `userId` is your own (then resolves to null). */
  removeGroupMember: (groupId: string, userId: string) =>
    request<{ group: GroupDetail | null }>({ method: 'DELETE', url: `/api/groups/${groupId}/members/${userId}` }).then((data) => data.group),
  joinTeam: (teamId: string) => request<{ group: GroupDetail }>({ method: 'POST', url: `/api/groups/${teamId}/join` }).then((data) => data.group),
  getLinkPreview: (url: string) =>
    request<{ preview: LinkPreview }>({ method: 'GET', url: '/api/link-preview', params: { url } }).then((data) => data.preview),
  getConversations: () =>
    request<{ conversations: Conversation[] }>({ method: 'GET', url: '/api/messages/conversations' }).then(
      (data) => data.conversations,
    ),
  openConversation: (target: { userId: string } | { phoneNumber: string }) =>
    request<{ conversation: Conversation }>({
      method: 'POST',
      url: '/api/messages/conversations/direct',
      data: target,
    }).then((data) => data.conversation),
  translateMessage: (messageId: string, targetLanguage?: string) =>
    request<{ message: Message }>({
      method: 'POST',
      url: `/api/messages/${messageId}/translate`,
      data: targetLanguage ? { targetLanguage } : {},
      timeout: 60_000,
    }).then((data) => data.message),
  submitScores: (scores: Record<string, number>) =>
    request<Record<string, never>>({ method: 'POST', url: '/api/games/scores', data: { scores } }).then(() => undefined),
  getLeaderboard: (game: string, scope: 'everyone' | 'contacts') =>
    request<{ entries: LeaderboardEntry[]; me: LeaderboardEntry | null }>({ method: 'GET', url: '/api/games/leaderboard', params: { game, scope } }),
  gameSpeech: (language: string, text: string) =>
    request<{ url: string }>({ method: 'POST', url: '/api/games/speech', data: { language, text }, timeout: 60_000 }).then((data) => data.url),
  speakMessage: (messageId: string, targetLanguage?: string) =>
    request<{ message: Message }>({
      method: 'POST',
      url: `/api/messages/${messageId}/speech`,
      data: targetLanguage ? { targetLanguage } : {},
      timeout: 90_000,
    }).then((data) => data.message),

  /** Deletes calls from my log only. */
  deleteCalls: (callIds: string[]) => request<null>({ method: 'POST', url: '/api/calls/delete', data: { callIds } }),
  getCalls: (filter: 'all' | 'missed') =>
    request<{ calls: CallRecord[] }>({ method: 'GET', url: '/api/calls', params: { filter } }).then(
      (data) => data.calls,
    ),
  scheduledCalls: () =>
    request<{ scheduledCalls: ScheduledCall[] }>({ method: 'GET', url: '/api/calls/scheduled' }).then((data) => data.scheduledCalls),
  scheduleCall: (input: ScheduleCallInput) =>
    request<{ scheduledCall: ScheduledCall }>({ method: 'POST', url: '/api/calls/scheduled', data: input }).then(
      (data) => data.scheduledCall,
    ),
  scheduledInviteCode: (id: string) =>
    request<{ code: string }>({ method: 'POST', url: `/api/calls/scheduled/${encodeURIComponent(id)}/link` }).then((data) => data.code),
  scheduledInvitePreview: (code: string) =>
    request<{ invite: ScheduledCallInvite }>({ method: 'GET', url: `/api/calls/scheduled/invite/${encodeURIComponent(code)}` }).then((data) => data.invite),
  acceptScheduledInvite: (code: string) =>
    request<{ scheduledCall: ScheduledCall }>({ method: 'POST', url: `/api/calls/scheduled/invite/${encodeURIComponent(code)}/accept` }).then((data) => data.scheduledCall),
  cancelScheduledCall: (id: string) =>
    request<null>({ method: 'DELETE', url: `/api/calls/scheduled/${encodeURIComponent(id)}` }),
  deleteAccount: () => request<null>({ method: 'DELETE', url: '/api/auth/me' }),
  registerPushToken: (token: string, platform: 'ios' | 'android') =>
    request<null>({ method: 'POST', url: '/api/push/token', data: { token, platform } }),
  removePushToken: (token: string) => request<null>({ method: 'DELETE', url: '/api/push/token', data: { token } }),
  checkHandle: (handle: string) =>
    request<{ handle: string | null; valid: boolean; available: boolean }>({ method: 'GET', url: '/api/users/handle-available', params: { handle } }),
  lookupUsers: (q: string) => request<{ users: UserLookup[] }>({ method: 'GET', url: '/api/users/lookup', params: { q } }).then((data) => data.users),
  setTransferPin: (pin: string, currentPin?: string) => request<unknown>({ method: 'POST', url: '/api/credits/pin', data: { pin, ...(currentPin ? { currentPin } : {}) } }),
  removeTransferPin: (pin: string) => request<unknown>({ method: 'DELETE', url: '/api/credits/pin', data: { pin } }),
  transferCredits: (body: { to: string; amount: number; messageId?: string; pin?: string }) =>
    request<{ transfer: CreditTransfer; balance: CreditBalance; message: Message | null }>({ method: 'POST', url: '/api/credits/transfer', data: body }),
  transferCreditsInGroup: (body: { groupId: string; to: string[]; amount: number; messageId: string; pin?: string }) =>
    request<{ transfers: CreditTransfer[]; balance: CreditBalance; message: Message | null }>({ method: 'POST', url: '/api/credits/transfer-group', data: body }),
  getMyProProfile: () => request<{ profile: PublicProProfile | null }>({ method: 'GET', url: '/api/pro-profile/me' }).then((data) => data.profile),
  saveProProfile: (profile: Omit<ProProfile, 'updatedAt'>) =>
    request<{ profile: PublicProProfile }>({ method: 'PUT', url: '/api/pro-profile/me', data: profile }).then((data) => data.profile),
  deleteProProfile: () => request<unknown>({ method: 'DELETE', url: '/api/pro-profile/me' }),
  getProProfile: (userId: string) => request<{ profile: PublicProProfile }>({ method: 'GET', url: `/api/pro-profile/${userId}` }).then((data) => data.profile),
  getCredits: () => request<{ credits: CreditBalance }>({ method: 'GET', url: '/api/credits' }).then((result) => result.credits),
  /** Starts paying for a monthly plan: Paystack's page to open, and the address it returns to when done. */
  billingCheckout: (plan: 'plus' | 'vip') =>
    request<{ url: string; reference: string; returnUrl: string }>({ method: 'POST', url: '/api/billing/checkout', data: { plan } }),
  billingVerify: (reference: string) =>
    request<{ credits: CreditBalance }>({ method: 'POST', url: '/api/billing/verify', data: { reference }, timeout: 30_000 }).then((result) => result.credits),
  billingCancel: () => request<{ credits: CreditBalance }>({ method: 'POST', url: '/api/billing/cancel' }).then((result) => result.credits),
  captionToken: (callId: string) =>
    request<CaptionToken>({ method: 'POST', url: `/api/calls/${encodeURIComponent(callId)}/captions/token` }),
  getIceServers: () =>
    request<{ iceServers: IceServer[] }>({ method: 'GET', url: '/api/calls/ice-servers' }).then(
      (data) => data.iceServers,
    ),

  assistantThreads: () =>
    request<{ threads: AssistantThread[] }>({ method: 'GET', url: '/api/ai/assistant/threads' }).then(
      (data) => data.threads,
    ),
  createAssistantThread: () =>
    request<{ thread: AssistantThread }>({ method: 'POST', url: '/api/ai/assistant/threads', data: {} }).then(
      (data) => data.thread,
    ),
  renameAssistantThread: (threadId: string, title: string) =>
    request<{ thread: AssistantThread }>({
      method: 'PATCH',
      url: `/api/ai/assistant/threads/${threadId}`,
      data: { title },
    }).then((data) => data.thread),
  /** Resolves with the remaining topics (a fresh empty one if none are left). */
  deleteAssistantThread: (threadId: string) =>
    request<{ threads: AssistantThread[] }>({ method: 'DELETE', url: `/api/ai/assistant/threads/${threadId}` }).then(
      (data) => data.threads,
    ),
  /** A Sabi reply read aloud: Aunty in a Nigerian woman's voice, Uncle in a Nigerian man's. */
  sabiSpeech: (persona: SabiPersona, messageId: string) =>
    request<{ url: string }>({ method: 'POST', url: '/api/ai/assistant/speech', data: { persona, messageId }, timeout: 90_000 }).then((data) => data.url),
  assistantHistory: (threadId: string) =>
    request<{ messages: AssistantMessage[] }>({ method: 'GET', url: '/api/ai/assistant', params: { threadId } }).then(
      (data) => data.messages,
    ),
  /** `attachments` are upload paths; `replyLanguage` null lets Aunty Sabi follow the user's language. */
  /** `voice` is the upload path of a spoken question, from the talk screen. */
  askAssistant: (threadId: string, message: string, attachments: string[], replyLanguage: string | null, persona: SabiPersona, voice?: string) =>
    request<{ messages: AssistantMessage[]; thread: AssistantThread }>({
      method: 'POST',
      url: '/api/ai/assistant',
      data: { threadId, message, attachments, replyLanguage, persona, ...(voice ? { voice } : {}) },
      // Web searches and video analysis can take a while.
      timeout: 180_000,
    }),
  clearAssistant: (threadId: string) =>
    request<null>({ method: 'DELETE', url: '/api/ai/assistant', params: { threadId } }),

  getCreations: () =>
    request<{ creations: Creation[] }>({ method: 'GET', url: '/api/ai/images' }).then((data) => data.creations),
  getStudioQuota: () =>
    request<{ quota: StudioQuota }>({ method: 'GET', url: '/api/ai/images/quota' }).then((data) => data.quota),
  /** Starts a Studio picture on the server; the result arrives later over the socket. */
  generateImage: (prompt: string) =>
    request<{ job: StudioJob; quota: StudioQuota }>({
      method: 'POST',
      url: '/api/ai/images/generate',
      data: { prompt },
    }),
  getStudioJobs: () => request<{ jobs: StudioJob[]; quota: StudioQuota }>({ method: 'GET', url: '/api/ai/images/jobs' }),
  deleteCreation: (id: string) => request<null>({ method: 'DELETE', url: `/api/ai/images/${id}` }),
};

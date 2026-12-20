import { WEBSITE_URL } from '@/services/config';

/**
 * Invite links open the app on the right screen (see app/+native-intent.tsx); without the app,
 * the website's /open page offers to download it.
 */
export const groupInviteUrl = (code: string) => `${WEBSITE_URL}/open/join/${encodeURIComponent(code)}`;
export const scheduledInviteUrl = (code: string) => `${WEBSITE_URL}/open/invite/call/${encodeURIComponent(code)}`;

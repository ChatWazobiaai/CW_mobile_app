import { WEBSITE_URL } from './config';

/** The web address of a professional profile: what NFC taps and shares open. */
export const profileUrlOf = (profile: { handle: string | null; userId: string }) => `${WEBSITE_URL}/p/${profile.handle ?? profile.userId}`;

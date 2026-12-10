import type { LocalErrorCode } from '@/i18n';
import { toApiError } from '@/services/api';

export interface ThunkConfig {
  rejectValue: LocalErrorCode;
}

export function codeOf(error: unknown): LocalErrorCode {
  return toApiError(error).code;
}

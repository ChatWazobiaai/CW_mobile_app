import { useCallback, useSyncExternalStore } from 'react';

import { subscribeUploadProgress, uploadProgressOf } from '@/services/uploads';

/** How far the upload for `key` (a message id) has got, 0 to 1, or null when none is running. */
export function useUploadProgress(key: string): number | null {
  const read = useCallback(() => uploadProgressOf(key), [key]);
  return useSyncExternalStore(subscribeUploadProgress, read, read);
}

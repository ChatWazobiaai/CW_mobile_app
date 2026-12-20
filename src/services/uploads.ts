import { File as DiskFile } from 'expo-file-system';
import { FileSystemUploadType, createUploadTask } from 'expo-file-system/legacy';

import type { ApiEnvelope, StudioJob, StudioQuota, UploadKind, UploadResult } from '@/types/shared';

import { ApiError, refreshSession } from './api';
import { API_URL } from './config';
import { getAccessToken } from './tokenStorage';

export interface LocalFile {
  uri: string;
  mimeType: string;
  name: string;
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
  'audio/3gpp': '3gp',
  'audio/webm': 'webm',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/3gpp': '3gp',
};

/** Describes a file on disk for a multipart upload. */
export function localFile(uri: string, mimeType: string | null | undefined, fallbackMime: string): LocalFile {
  const type = (mimeType ?? fallbackMime).toLowerCase();
  const fromUri = uri.split('?')[0]?.split('.').pop()?.toLowerCase();
  const extension = EXTENSIONS[type] ?? (fromUri && fromUri.length <= 5 ? fromUri : 'bin');
  return { uri, mimeType: type, name: `upload-${Date.now()}.${extension}` };
}

async function postForm<T>(path: string, build: () => FormData, timeoutMs: number, retry = true): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${getAccessToken() ?? ''}` },
      body: build(),
      signal: controller.signal,
    });
  } catch (error) {
    throw new ApiError('NETWORK', error instanceof Error ? error.message : 'Network error');
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 401 && retry) {
    await refreshSession();
    return postForm<T>(path, build, timeoutMs, false);
  }
  let body: ApiEnvelope<T> | null = null;
  try {
    body = (await response.json()) as ApiEnvelope<T>;
  } catch {
    body = null;
  }
  if (!response.ok || !body?.success || body.data === null) {
    throw new ApiError(body?.code ?? 'UNKNOWN', body?.message ?? `Request failed (${response.status})`, response.status);
  }
  return body.data;
}

function appendFile(form: FormData, file: LocalFile): void {
  // Expo's fetch does not take React Native's { uri, name, type } descriptor. It takes a part that
  // names itself and hands over its bytes, which are read from disk only when the request is sent.
  const part = {
    name: file.name,
    type: file.mimeType,
    bytes: () => new DiskFile(file.uri).bytes(),
  };
  form.append('file', part as unknown as Blob);
}

/** Upload progress, 0 to 1, for each key passed to `uploadFile` (a message id); read with `useUploadProgress`. */
const progressByKey = new Map<string, number>();
const progressListeners = new Set<() => void>();

function setProgress(key: string, value: number | null): void {
  if (value === null) progressByKey.delete(key);
  else progressByKey.set(key, value);
  progressListeners.forEach((listener) => listener());
}

export function subscribeUploadProgress(listener: () => void): () => void {
  progressListeners.add(listener);
  return () => progressListeners.delete(listener);
}

export function uploadProgressOf(key: string): number | null {
  return progressByKey.get(key) ?? null;
}

/** Sends the file with the native uploader, which reports how many bytes have gone out. */
async function uploadWithProgress(file: LocalFile, kind: UploadKind, key: string, retry = true): Promise<UploadResult> {
  setProgress(key, 0);
  const task = createUploadTask(
    `${API_URL}/api/uploads`,
    file.uri,
    {
      httpMethod: 'POST',
      uploadType: FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: file.mimeType,
      parameters: { kind },
      headers: { Accept: 'application/json', Authorization: `Bearer ${getAccessToken() ?? ''}` },
    },
    ({ totalBytesSent, totalBytesExpectedToSend }) => {
      // Hold the last few percent back until the server has stored the file.
      if (totalBytesExpectedToSend > 0) setProgress(key, Math.min(0.95, totalBytesSent / totalBytesExpectedToSend));
    },
  );
  const timer = setTimeout(() => void task.cancelAsync(), kind === 'video' ? 300_000 : 120_000);
  let result: Awaited<ReturnType<typeof task.uploadAsync>>;
  try {
    result = await task.uploadAsync();
  } catch (error) {
    setProgress(key, null);
    throw new ApiError('NETWORK', error instanceof Error ? error.message : 'Network error');
  } finally {
    clearTimeout(timer);
  }
  if (!result) {
    setProgress(key, null);
    throw new ApiError('NETWORK', 'The upload was stopped.');
  }
  if (result.status === 401 && retry) {
    await refreshSession();
    return uploadWithProgress(file, kind, key, false);
  }
  let body: ApiEnvelope<UploadResult> | null = null;
  try {
    body = JSON.parse(result.body) as ApiEnvelope<UploadResult>;
  } catch {
    body = null;
  }
  if (result.status < 200 || result.status >= 300 || !body?.success || body.data === null) {
    setProgress(key, null);
    throw new ApiError(body?.code ?? 'UNKNOWN', body?.message ?? `Request failed (${result.status})`, result.status);
  }
  setProgress(key, 1);
  // Let the bar reach the end before it disappears.
  setTimeout(() => setProgress(key, null), 400);
  return body.data;
}

/**
 * Uploads a voice note, photo, video or avatar; the server stores it in Backblaze B2. Pass a
 * `progressKey` (such as the message id) to follow the upload with `useUploadProgress`.
 */
export function uploadFile(file: LocalFile, kind: UploadKind, progressKey?: string): Promise<UploadResult> {
  if (progressKey) return uploadWithProgress(file, kind, progressKey);
  return postForm<UploadResult>(
    '/api/uploads',
    () => {
      const form = new FormData();
      form.append('kind', kind);
      appendFile(form, file);
      return form;
    },
    // Videos can be tens of megabytes on a slow connection.
    kind === 'video' ? 300_000 : 120_000,
  );
}

/** Starts a Studio edit on the server; the result arrives later over the socket. */
export function editImage(file: LocalFile, prompt: string): Promise<{ job: StudioJob; quota: StudioQuota }> {
  return postForm<{ job: StudioJob; quota: StudioQuota }>(
    '/api/ai/images/edit',
    () => {
      const form = new FormData();
      form.append('prompt', prompt);
      appendFile(form, file);
      return form;
    },
    120_000,
  );
}

/** Sends a recorded attempt at a game word; the server transcribes it and scores it against the accepted spellings. */
export function checkPronunciation(
  uri: string,
  language: string,
  accepted: string[],
): Promise<{ heard: string; score: number; passed: boolean }> {
  const file = localFile(uri, null, 'audio/m4a');
  return postForm<{ heard: string; score: number; passed: boolean }>(
    '/api/games/pronounce',
    () => {
      const form = new FormData();
      form.append('language', language);
      form.append('accepted', JSON.stringify(accepted));
      appendFile(form, file);
      return form;
    },
    60_000,
  );
}

/** Every upload still going, with its progress (0 to 1). */
export function activeUploads(): { key: string; progress: number }[] {
  return [...progressByKey.entries()].map(([key, progress]) => ({ key, progress }));
}

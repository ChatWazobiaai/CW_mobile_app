import { io, type Socket } from 'socket.io-client';

import type { LocalErrorCode } from '@/i18n';
import type { Ack, ClientToServerEvents, ServerToClientEvents } from '@/types/shared';

import { ApiError, refreshSession } from './api';
import { API_URL } from './config';
import { getAccessToken } from './tokenStorage';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: AppSocket | null = null;

/** The single app-wide connection. Created lazily, connected by the socket provider. */
export function getSocket(): AppSocket {
  if (socket) return socket;
  const created: AppSocket = io(API_URL, {
    autoConnect: false,
    transports: ['websocket'],
    // The token is read on every (re)connection attempt so a refreshed token is always used.
    auth: (callback) => callback({ token: getAccessToken() ?? '' }),
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
    reconnectionDelayMax: 8000,
    randomizationFactor: 0.4,
    timeout: 15_000,
  });

  created.on('connect_error', (error) => {
    // An expired access token is refreshed and the connection retried; other failures
    // (network, server down) are handled by socket.io's own backoff.
    if (error.message === 'TOKEN_EXPIRED' || error.message === 'UNAUTHORIZED') {
      refreshSession()
        .then(() => {
          if (!created.connected) created.connect();
        })
        .catch(() => undefined);
    }
  });

  socket = created;
  return created;
}

export function connectSocket(): void {
  const current = getSocket();
  if (!current.connected) current.connect();
}

export function disconnectSocket(): void {
  socket?.disconnect();
}

const ACK_TIMEOUT_MS = 20_000;

/** Wraps an acknowledged emit in a promise that rejects with a localisable ApiError. */
export function withAck<T>(emit: (ack: (response: Ack<T>) => void) => void, timeoutMs = ACK_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (!getSocket().connected) {
      reject(new ApiError('NETWORK', 'Socket is not connected'));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new ApiError('NETWORK', 'The server did not answer in time'));
    }, timeoutMs);
    emit((response) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (response.ok) resolve(response.data);
      else reject(new ApiError(response.code as LocalErrorCode, response.message));
    });
  });
}

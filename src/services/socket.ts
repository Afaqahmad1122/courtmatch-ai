import { io, Socket } from 'socket.io-client';
import { BASE_URL } from './V1/axios';
import store from '../redux/store';

let userSocket: Socket | null = null;
let userSocketId: string | null = null;

export function getUserSocket(userId: string | number) {
  const nextUserSocketId = String(userId);

  if (userSocket && userSocketId === nextUserSocketId) {
    return userSocket;
  }

  if (userSocket) {
    userSocket.disconnect();
  }

  userSocketId = nextUserSocketId;
  const url = `${BASE_URL}?userid=${nextUserSocketId}`;
  console.log(`[socket] connecting to ${url}`);
  userSocket = io(url, {
    // `auth` as a callback is re-invoked on every (re)connection attempt —
    // a plain object would freeze whatever token was live at the first
    // connect, so a later refresh (or reconnect after the id_token expires)
    // would keep authenticating with a stale one indefinitely.
    auth: cb =>
      cb({
        tenant_id: 4,
        token: store.getState().userReducer.token?.id_token,
        impersonate: store.getState().userReducer.impersonate,
        actAs: store.getState().userReducer.actAs,
        tenant_id: '4',
      }),
    // Skip the polling->websocket upgrade dance; RN has no same-origin/CORS
    // reason to start on polling like a browser tab might.
    transports: ['websocket'],
  });

  userSocket.on('connect', () => {
    console.log(`[socket] connected id=${userSocket?.id} url=${url}`);
  });
  userSocket.on('disconnect', reason => {
    console.log(`[socket] disconnected reason=${reason} url=${url}`);
  });
  userSocket.on('connect_error', err => {
    console.log(`[socket] connect_error message=${err?.message} url=${url}`);
  });

  return userSocket;
}

/**
 * Emits a socket event and resolves/rejects from its ack callback, so
 * server-side write actions (send/edit message, react, ...) can be awaited
 * like an HTTP call. Rejects on `{ error }` acks or if no ack arrives in time.
 */
export function emitWithAck<T = any>(
  socket: Socket,
  event: string,
  payload: any,
  timeoutMs = 10000,
): Promise<T> {
  console.log(
    `[socket] emit "${event}" connected=${socket?.connected} id=${socket?.id}`,
  );
  if (!socket || !socket.connected) {
    return Promise.reject(new Error('Socket not connected'));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      console.log(
        `[socket] "${event}" timed out after ${timeoutMs}ms — connected=${socket.connected} id=${socket.id}`,
      );
      reject(new Error('Request timed out'));
    }, timeoutMs);

    socket.emit(event, payload, (response: any) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (response?.error) {
        console.log(`[socket] "${event}" acked with error: ${response.error}`);
        reject(new Error(response.error));
      } else {
        console.log(`[socket] "${event}" acked ok`);
        resolve(response);
      }
    });
  });
}

export function disconnectUserSocket(userId?: string | number) {
  if (!userSocket) return;
  if (userId !== undefined && userSocketId !== String(userId)) return;

  userSocket.disconnect();
  userSocket = null;
  userSocketId = null;
}

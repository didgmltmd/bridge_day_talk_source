import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServerEvents, ServerToClientEvents } from '../../shared/protocol';
import { basePath } from './base';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: GameSocket | null = null;

export function getSocket(): GameSocket {
  if (!socket) {
    socket = io({
      path: `${basePath()}socket.io`,
      reconnectionDelay: 400,
      reconnectionDelayMax: 2500,
      timeout: 8000,
    });
  }
  return socket;
}

export const NETWORK_ERROR = '서버 응답이 늦어요. 잠시 뒤 다시 눌러 주세요';

/** 응답을 못 받으면(시간 초과) 실패로 돌려준다 */
export function failAck(error = NETWORK_ERROR): Ack {
  return { ok: false, error };
}

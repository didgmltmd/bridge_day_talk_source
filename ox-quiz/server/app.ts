// HTTP(화면 파일) + Socket.IO(실시간) 서버. 시험에서도 그대로 띄울 수 있게 함수로 둔다.

import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import express from 'express';
import { Server, type Socket } from 'socket.io';
import { z } from 'zod';
import { LIMITS, type Ack, type ClientToServerEvents, type HostCommand, type JoinAck, type ServerToClientEvents } from '../shared/protocol.js';
import { Game } from './game.js';
import { loadQuiz } from './quiz.js';
import { loadSnapshot, saveSnapshot } from './store.js';

interface SocketData {
  playerId: string | null;
  isHost: boolean;
  hostFails: number;
  windowStart: number;
  events: number;
}

type GameIo = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export interface ServerOptions {
  port: number;
  /** 기본 127.0.0.1 (Funnel이 이 주소로 넘겨 준다) */
  host?: string;
  hostKey: string;
  publicUrl: string | null;
  dataDir: string;
  quizFile: string;
  /** 빌드한 화면 폴더(dist/client). 없으면 화면 없이 실시간 서버만 뜬다 */
  clientDir: string | null;
  /**
   * 발표 덱 빌드 폴더(../deck/dist). 있으면 이 PC에서 연 요청에만 /deck/ 으로 내준다.
   * 덱과 무대가 같은 출처라 덱이 무대를 iframe으로 띄워도 전체 화면이 유지되고, 클리커가 무대로 이어진다
   */
  deckDir?: string | null;
  now?: () => number;
  tickMs?: number;
  broadcastMs?: number;
  saveMs?: number;
  /** 새 참가자 만드는 속도 한도(시험에서 줄여 쓴다) */
  joinLimit?: { count: number; windowMs: number };
  log?: (msg: string) => void;
}

export interface RunningServer {
  port: number;
  url: string;
  game: Game;
  close(): Promise<void>;
}

const EVENT_WINDOW_MS = 10_000;
const EVENT_LIMIT = 60;
const HOST_FAIL_LIMIT = 8;

const TOO_FAST = '너무 빠르게 보내고 있어요. 잠시 뒤에 다시 해 주세요';
const BAD_REQUEST = '잘못된 요청이에요';
const NEED_JOIN = '먼저 입장해 주세요';

const JoinSchema = z.object({ name: z.string().max(100).optional(), token: z.string().max(100).optional() });
const AnswerSchema = z.object({ index: z.number().int().min(0).max(1000), choice: z.enum(['O', 'X']) });
const AskSchema = z.object({ text: z.string().max(2000), anonymous: z.boolean() });
const LikeSchema = z.object({ id: z.string().min(1).max(40) });
const AuthSchema = z.object({ key: z.string().min(1).max(200) });
const PhaseSchema = z.enum(['lobby', 'question', 'locked', 'reveal', 'final', 'qa']);
const CommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('next'), expect: z.object({ phase: PhaseSchema, index: z.number().int().min(-1).max(1000) }).optional() }),
  z.object({ type: z.literal('kick'), playerId: z.string().min(1).max(40) }),
  z.object({ type: z.literal('goto-qa') }),
  z.object({ type: z.literal('leave-qa') }),
  z.object({ type: z.literal('add-time'), seconds: z.number().finite() }),
  z.object({ type: z.literal('reset') }),
  z.object({ type: z.literal('reload-quiz') }),
  z.object({ type: z.literal('qa-open'), open: z.boolean() }),
  z.object({ type: z.literal('qa-select'), id: z.string().max(40).nullable() }),
  z.object({ type: z.literal('qa-answered'), id: z.string().max(40), answered: z.boolean() }),
  z.object({ type: z.literal('qa-status'), id: z.string().max(40), status: z.enum(['visible', 'hidden']) }),
]);

const digest = (text: string) => createHash('sha256').update(text).digest();

function defaultLog(msg: string): void {
  console.log(`[${new Date().toLocaleTimeString('ko-KR', { hour12: false })}] ${msg}`);
}

/** 응답 콜백 없이 보낸 요청에도 서버가 멈추지 않게 감싼다 */
function replyOf<T>(ack: unknown): (res: T) => void {
  return typeof ack === 'function' ? (ack as (res: T) => void) : () => undefined;
}

export async function startServer(opts: ServerOptions): Promise<RunningServer> {
  const log = opts.log ?? defaultLog;
  const now = opts.now ?? Date.now;
  const tickMs = opts.tickMs ?? 200;
  const broadcastMs = opts.broadcastMs ?? 120;
  const saveMs = opts.saveMs ?? 800;
  const publicUrl = opts.publicUrl;
  const stateFile = join(opts.dataDir, 'state.json');
  const keyDigest = digest(opts.hostKey);

  const quiz = loadQuiz(opts.quizFile);
  const snap = loadSnapshot(stateFile, log);
  let game: Game;
  if (snap) {
    const restored = Game.restore(quiz, snap, now);
    game = restored.game;
    log(restored.note ?? '저장된 진행 상태를 이어서 열었어요');
  } else {
    game = new Game(quiz, now);
  }

  // ───────── 화면 파일 ─────────
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    // 같은 출처의 발표 덱(/deck/)만 무대를 iframe으로 띄울 수 있다. 다른 사이트는 여전히 못 띄운다
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, phase: game.phase, players: game.publicState(publicUrl).players.total });
  });

  const clientDir = opts.clientDir ? resolve(opts.clientDir) : null;
  if (clientDir && existsSync(join(clientDir, 'index.html'))) {
    const page = (file: string, name?: string) => (req: express.Request, res: express.Response) => {
      // /stage/ 처럼 끝에 / 가 붙으면 상대 경로가 어긋나므로 /stage 로 돌려보낸다.
      // 바깥 앞부분(/ox)은 서버가 모르므로 상대 주소로 보낸다
      if (name && req.path.endsWith('/')) {
        res.redirect(302, `../${name}${req.url.slice(req.path.length)}`);
        return;
      }
      res.sendFile(join(clientDir, file), { headers: { 'Cache-Control': 'no-cache' } });
    };
    app.get(['/', '/index.html'], page('index.html'));
    app.get(['/stage', '/stage.html'], page('stage.html', 'stage'));
    app.get(['/host', '/host.html'], page('host.html', 'host'));
    app.use('/assets', express.static(join(clientDir, 'assets'), { index: false, immutable: true, maxAge: '365d' }));
    app.use(express.static(clientDir, { index: false, maxAge: '1h' }));
  } else if (clientDir) {
    log(`화면 파일이 없어요(${clientDir}). npm run build 를 먼저 하세요`);
  }

  // 발표 덱: 이 PC에서 직접 연 요청에만 내준다. Funnel 같은 프록시를 거친 요청(공개 주소)에는 없는 페이지로 답한다
  const deckDir = opts.deckDir ? resolve(opts.deckDir) : null;
  if (deckDir && existsSync(join(deckDir, 'index.html'))) {
    const local = (req: express.Request) => {
      if (req.headers['x-forwarded-for'] || req.headers['x-forwarded-host'] || req.headers.forwarded) return false;
      const host = (req.headers.host ?? '').replace(/:\d+$/, '');
      return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    };
    app.use(
      '/deck',
      (req, res, next) => {
        if (!local(req)) {
          res.status(404).type('text/plain; charset=utf-8').send('찾는 페이지가 없어요');
          return;
        }
        // 덱은 상대 주소(./assets)를 쓰므로 /deck 은 /deck/ 로 보낸다
        const pathname = req.originalUrl.split('?')[0];
        if (pathname === '/deck') {
          res.redirect(302, `deck/${req.originalUrl.slice(pathname.length)}`);
          return;
        }
        next();
      },
      express.static(deckDir, {
        index: 'index.html',
        setHeaders: (res, file) => {
          if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
        },
      }),
    );
  } else if (deckDir) {
    log(`발표 덱이 없어요(${deckDir}). deck 폴더에서 npm run build 를 하면 /deck/ 에서 열려요`);
  }

  app.use((_req, res) => {
    res.status(404).type('text/plain; charset=utf-8').send('찾는 페이지가 없어요');
  });

  // ───────── 실시간 ─────────
  const httpServer = createServer(app);
  const io: GameIo = new Server(httpServer, {
    path: '/socket.io',
    serveClient: false,
    maxHttpBufferSize: 16_000,
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });

  const allow = (socket: GameSocket): boolean => {
    const t = Date.now();
    if (t - socket.data.windowStart > EVENT_WINDOW_MS) {
      socket.data.windowStart = t;
      socket.data.events = 0;
    }
    socket.data.events++;
    return socket.data.events <= EVENT_LIMIT;
  };

  const keyMatches = (key: string) => timingSafeEqual(digest(key), keyDigest);

  // 새 참가자를 만드는 속도를 판 전체로 묶는다(소켓을 바꿔 가며 도배 입장하는 것을 막는다)
  const joinLimit = opts.joinLimit ?? { count: LIMITS.joinsPerWindow, windowMs: LIMITS.joinWindowMs };
  let recentJoins: number[] = [];
  const canCreatePlayer = () => {
    const t = Date.now();
    recentJoins = recentJoins.filter((at) => t - at < joinLimit.windowMs);
    return recentJoins.length < joinLimit.count;
  };

  // 상태가 바뀌면 묶어서 보낸다(답이 몰려도 초당 수십 번만 보낸다)
  let broadcastTimer: NodeJS.Timeout | null = null;
  let lastBroadcast = 0;
  const flush = () => {
    broadcastTimer = null;
    lastBroadcast = Date.now();
    io.emit('state', game.publicState(publicUrl));
    for (const socket of io.sockets.sockets.values()) {
      if (socket.data.playerId) socket.emit('me', game.meState(socket.data.playerId));
    }
    if (io.sockets.adapter.rooms.get('hosts')?.size) {
      io.to('hosts').emit('host:state', game.hostState(Boolean(publicUrl)));
    }
  };
  const scheduleBroadcast = () => {
    if (broadcastTimer) return;
    broadcastTimer = setTimeout(flush, Math.max(0, broadcastMs - (Date.now() - lastBroadcast)));
  };

  let saveTimer: NodeJS.Timeout | null = null;
  const saveNow = () => {
    try {
      saveSnapshot(stateFile, game.snapshot());
    } catch (err) {
      log(`상태 저장 실패: ${(err as Error).message}`);
    }
  };
  const scheduleSave = () => {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveNow();
    }, saveMs);
  };

  game.onChange(() => {
    scheduleBroadcast();
    scheduleSave();
  });

  const tickTimer = setInterval(() => game.tick(), tickMs);

  io.on('connection', (socket: GameSocket) => {
    socket.data.playerId = null;
    socket.data.isHost = false;
    socket.data.hostFails = 0;
    socket.data.windowStart = Date.now();
    socket.data.events = 0;
    socket.emit('state', game.publicState(publicUrl));

    socket.on('player:join', (payload, ack) => {
      const reply = replyOf<JoinAck>(ack);
      if (!allow(socket)) return reply({ ok: false, code: 'invalid', error: TOO_FAST });
      const parsed = JoinSchema.safeParse(payload);
      if (!parsed.success) return reply({ ok: false, code: 'invalid', error: BAD_REQUEST });
      const resuming = Boolean(parsed.data.token && game.hasToken(parsed.data.token));
      if (!resuming) {
        // 한 연결에서는 한 사람만 만든다(닉네임을 바꿔 가며 자리를 채우는 것을 막는다)
        if (socket.data.playerId && game.hasPlayer(socket.data.playerId)) {
          return reply({ ok: false, code: 'invalid', error: '이미 입장했어요' });
        }
        if (parsed.data.name !== undefined && !canCreatePlayer()) {
          return reply({ ok: false, code: 'full', error: '지금 입장하는 사람이 많아요. 잠시 뒤 다시 눌러 주세요' });
        }
      }
      const res = game.join(parsed.data);
      if (res.ok && !resuming) recentJoins.push(Date.now());
      if (res.ok && socket.data.playerId !== res.playerId) {
        const before = socket.data.playerId;
        socket.data.playerId = res.playerId;
        if (before) game.setOnline(before, -1);
        game.setOnline(res.playerId, 1);
      }
      reply(res);
      if (res.ok) socket.emit('me', game.meState(res.playerId));
    });

    socket.on('player:answer', (payload, ack) => {
      const reply = replyOf<Ack>(ack);
      if (!allow(socket)) return reply({ ok: false, error: TOO_FAST });
      const playerId = socket.data.playerId;
      if (!playerId) return reply({ ok: false, error: NEED_JOIN });
      const parsed = AnswerSchema.safeParse(payload);
      if (!parsed.success) return reply({ ok: false, error: BAD_REQUEST });
      reply(game.answer(playerId, parsed.data.index, parsed.data.choice));
    });

    socket.on('qa:ask', (payload, ack) => {
      const reply = replyOf<Ack>(ack);
      if (!allow(socket)) return reply({ ok: false, error: TOO_FAST });
      const playerId = socket.data.playerId;
      if (!playerId) return reply({ ok: false, error: NEED_JOIN });
      const parsed = AskSchema.safeParse(payload);
      if (!parsed.success) return reply({ ok: false, error: BAD_REQUEST });
      reply(game.ask(playerId, parsed.data.text, parsed.data.anonymous));
    });

    socket.on('qa:like', (payload, ack) => {
      const reply = replyOf<Ack>(ack);
      if (!allow(socket)) return reply({ ok: false, error: TOO_FAST });
      const playerId = socket.data.playerId;
      if (!playerId) return reply({ ok: false, error: NEED_JOIN });
      const parsed = LikeSchema.safeParse(payload);
      if (!parsed.success) return reply({ ok: false, error: BAD_REQUEST });
      reply(game.like(playerId, parsed.data.id));
    });

    socket.on('host:auth', (payload, ack) => {
      const reply = replyOf<Ack>(ack);
      if (socket.data.hostFails >= HOST_FAIL_LIMIT) {
        return reply({ ok: false, error: '열쇠를 너무 많이 틀렸어요. 새로고침한 뒤 다시 해 주세요' });
      }
      const parsed = AuthSchema.safeParse(payload);
      if (!parsed.success) return reply({ ok: false, error: BAD_REQUEST });
      if (!keyMatches(parsed.data.key.trim())) {
        socket.data.hostFails++;
        return reply({ ok: false, error: '열쇠가 맞지 않아요' });
      }
      socket.data.isHost = true;
      void socket.join('hosts');
      reply({ ok: true });
      socket.emit('host:state', game.hostState(Boolean(publicUrl)));
    });

    socket.on('host:command', (payload, ack) => {
      const reply = replyOf<Ack>(ack);
      if (!socket.data.isHost) return reply({ ok: false, error: '진행자만 할 수 있어요' });
      if (!allow(socket)) return reply({ ok: false, error: TOO_FAST });
      const parsed = CommandSchema.safeParse(payload);
      if (!parsed.success) return reply({ ok: false, error: BAD_REQUEST });
      const cmd = parsed.data as HostCommand;
      if (cmd.type === 'reload-quiz') {
        try {
          const res = game.setQuiz(loadQuiz(opts.quizFile));
          if (res.ok) log('문제 파일을 다시 불러왔어요');
          return reply(res);
        } catch (err) {
          return reply({ ok: false, error: (err as Error).message });
        }
      }
      if (cmd.type === 'reset') {
        game.reset();
        for (const s of io.sockets.sockets.values()) s.data.playerId = null;
        io.emit('session:reset');
        log('처음부터 다시 시작했어요');
        return reply({ ok: true });
      }
      const res = game.command(cmd);
      if (res.ok && cmd.type === 'kick') {
        // 내보낸 사람의 화면은 입장 화면으로 돌린다
        for (const s of io.sockets.sockets.values()) {
          if (s.data.playerId === cmd.playerId) {
            s.data.playerId = null;
            s.emit('me', null);
          }
        }
      }
      reply(res);
    });

    socket.on('time:sync', (ack) => {
      if (!allow(socket)) return;
      replyOf<number>(ack)(now());
    });

    socket.on('disconnect', () => {
      if (socket.data.playerId) game.setOnline(socket.data.playerId, -1);
    });
  });

  await new Promise<void>((resolvePromise, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(opts.port, opts.host ?? '127.0.0.1', () => {
      httpServer.off('error', reject);
      resolvePromise();
    });
  });
  const port = (httpServer.address() as AddressInfo).port;

  let closed = false;
  return {
    port,
    url: `http://127.0.0.1:${port}`,
    game,
    close: async () => {
      if (closed) return;
      closed = true;
      clearInterval(tickTimer);
      if (broadcastTimer) clearTimeout(broadcastTimer);
      if (saveTimer) clearTimeout(saveTimer);
      saveNow();
      await new Promise<void>((resolvePromise) => {
        void io.close(() => resolvePromise());
      });
    },
  };
}

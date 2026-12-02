import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { io as connectClient, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  HostState,
  JoinAck,
  MeState,
  PublicState,
  ServerToClientEvents,
} from '../shared/protocol.js';
import { startServer, type RunningServer } from '../server/app.js';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

interface Probe {
  socket: Client;
  state: PublicState | null;
  me: MeState | null;
  host: HostState | null;
  resets: number;
}

const QUIZ = {
  title: '통합 시험',
  defaultTimeLimitSec: 3,
  questions: [
    { text: '하나', answer: 'O' },
    { text: '둘', answer: 'X' },
  ],
};

const open: Probe[] = [];
const servers: RunningServer[] = [];
const dirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'oxq-'));
  dirs.push(dir);
  return dir;
}

async function launch(
  dir: string,
  quiz: object = QUIZ,
  extra: { joinLimit?: { count: number; windowMs: number }; clientDir?: string; deckDir?: string } = {},
): Promise<RunningServer> {
  writeFileSync(join(dir, 'quiz.json'), JSON.stringify(quiz));
  const server = await startServer({
    port: 0,
    hostKey: 'test-key',
    publicUrl: 'https://example.test/ox/',
    dataDir: join(dir, 'data'),
    quizFile: join(dir, 'quiz.json'),
    clientDir: extra.clientDir ?? null,
    deckDir: extra.deckDir ?? null,
    joinLimit: extra.joinLimit,
    tickMs: 50,
    broadcastMs: 10,
    saveMs: 20,
    log: () => undefined,
  });
  servers.push(server);
  return server;
}

/** Host 같은 머리글을 직접 넣어 보내야 해서 fetch 대신 node:http 로 요청한다 */
function statusOf(server: RunningServer, path: string, headers: Record<string, string>): Promise<number> {
  const u = new URL(server.url);
  return new Promise((resolve, reject) => {
    const req = request({ hostname: u.hostname, port: u.port, path, headers }, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    req.on('error', reject);
    req.end();
  });
}

async function probe(server: RunningServer): Promise<Probe> {
  const socket: Client = connectClient(server.url, { path: '/socket.io', transports: ['websocket'], forceNew: true, reconnection: false });
  const p: Probe = { socket, state: null, me: null, host: null, resets: 0 };
  socket.on('state', (s) => (p.state = s));
  socket.on('me', (m) => (p.me = m));
  socket.on('host:state', (h) => (p.host = h));
  socket.on('session:reset', () => p.resets++);
  open.push(p);
  await until(() => socket.connected && p.state !== null);
  return p;
}

async function until(cond: () => boolean, timeout = 4000): Promise<void> {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > timeout) throw new Error('기다리던 상태가 오지 않았어요');
    await new Promise((r) => setTimeout(r, 15));
  }
}

async function joinAs(server: RunningServer, name: string) {
  const p = await probe(server);
  const res = (await p.socket.timeout(3000).emitWithAck('player:join', { name })) as JoinAck;
  if (!res.ok) throw new Error(res.error);
  await until(() => p.me?.name === name);
  return { p, res };
}

async function hostOf(server: RunningServer): Promise<Probe> {
  const h = await probe(server);
  const res = await h.socket.timeout(3000).emitWithAck('host:auth', { key: 'test-key' });
  expect(res).toEqual({ ok: true });
  await until(() => h.host !== null);
  return h;
}

const cmd = (h: Probe, payload: Parameters<ClientToServerEvents['host:command']>[0]) =>
  h.socket.timeout(3000).emitWithAck('host:command', payload);

afterEach(async () => {
  for (const p of open.splice(0)) p.socket.disconnect();
  for (const s of servers.splice(0)) await s.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('실시간 서버', () => {
  it('30명이 한 판을 끝까지 하고 질문까지 주고받는다', async () => {
    const server = await launch(tempDir());
    const host = await hostOf(server);
    const stage = await probe(server);
    const players = [] as Awaited<ReturnType<typeof joinAs>>[];
    for (let i = 0; i < 30; i++) players.push(await joinAs(server, `참가${i}`));
    await until(() => stage.state?.players.online === 30);
    expect(stage.state?.publicUrl).toBe('https://example.test/ox/');

    expect(await cmd(host, { type: 'next' })).toEqual({ ok: true });
    await until(() => players.every(({ p }) => p.state?.phase === 'question'));
    // 동시에 답한다: 20명 O, 10명 X
    const acks = await Promise.all(
      players.map(({ p }, i) => p.socket.timeout(3000).emitWithAck('player:answer', { index: 0, choice: i < 20 ? 'O' : 'X' })),
    );
    expect(acks.every((a) => a.ok)).toBe(true);
    // 모두 답했으니 저절로 마감, 무대에 분포가 뜬다
    await until(() => stage.state?.phase === 'locked');
    expect(stage.state?.distribution).toEqual({ O: 20, X: 10 });
    expect(stage.state?.question?.answer).toBeNull();

    await cmd(host, { type: 'next' });
    await until(() => stage.state?.phase === 'reveal');
    expect(stage.state?.question?.answer).toBe('O');
    expect(stage.state?.survivors).toBe(20);
    await until(() => players[0].p.me?.result === 'correct' && players[25].p.me?.result === 'wrong');

    await cmd(host, { type: 'next' }); // 둘째 문제
    await until(() => stage.state?.question?.index === 1);
    await players[0].p.socket.timeout(3000).emitWithAck('player:answer', { index: 1, choice: 'X' });
    await cmd(host, { type: 'next' }); // 마감
    await cmd(host, { type: 'next' }); // 정답
    await cmd(host, { type: 'next' }); // 최종
    await until(() => stage.state?.phase === 'final');
    expect(stage.state?.leaderboard?.[0]).toMatchObject({ rank: 1, name: '참가0', correct: 2, alive: true });
    expect(stage.state?.survivors).toBe(1);
    await until(() => players[0].p.me?.rank === 1);

    await cmd(host, { type: 'next' });
    await until(() => stage.state?.phase === 'qa');
    const asked = await players[3].p.socket.timeout(3000).emitWithAck('qa:ask', { text: '해결사가 되려면 뭘 먼저 해야 하나요?', anonymous: true });
    expect(asked).toEqual({ ok: true });
    await until(() => (stage.state?.qa.items.length ?? 0) === 1);
    const qid = stage.state!.qa.items[0].id;
    await players[4].p.socket.timeout(3000).emitWithAck('qa:like', { id: qid });
    await players[5].p.socket.timeout(3000).emitWithAck('qa:like', { id: qid });
    await until(() => stage.state?.qa.items[0].likes === 2);
    // 익명 질문은 진행자에게도 이름을 보내지 않는다
    expect(host.host?.qa[0]).toMatchObject({ name: '', anonymous: true });
    await cmd(host, { type: 'qa-select', id: qid });
    await until(() => players[9].p.state?.qa.selectedId === qid);
  });

  it('시간이 끝나면 서버가 스스로 마감한다', async () => {
    const server = await launch(tempDir());
    const host = await hostOf(server);
    const { p } = await joinAs(server, '혼자');
    await joinAs(server, '안답함');
    await cmd(host, { type: 'next' });
    await until(() => p.state?.phase === 'question');
    await p.socket.timeout(3000).emitWithAck('player:answer', { index: 0, choice: 'O' });
    expect(p.state?.phase).toBe('question'); // 한 명이 아직 안 골랐다
    await until(() => p.state?.phase === 'locked', 5000);
    const late = await p.socket.timeout(3000).emitWithAck('player:answer', { index: 0, choice: 'X' });
    expect(late.ok).toBe(false);
  });

  it('진행자 열쇠가 없으면 명령을 받지 않고, 틀린 열쇠는 거절한다', async () => {
    const server = await launch(tempDir());
    const stranger = await probe(server);
    expect(await cmd(stranger, { type: 'next' })).toMatchObject({ ok: false, error: '진행자만 할 수 있어요' });
    expect(await stranger.socket.timeout(3000).emitWithAck('host:auth', { key: 'wrong' })).toMatchObject({ ok: false });
    // 이상한 요청에도 서버는 멀쩡하다
    expect(await stranger.socket.timeout(3000).emitWithAck('player:answer', { index: -1, choice: 'Z' } as never)).toMatchObject({ ok: false });
    expect(server.game.phase).toBe('lobby');
  });

  it('너무 빠르게 보내면 잠깐 막는다', async () => {
    const server = await launch(tempDir());
    const { p } = await joinAs(server, '연타');
    const results = await Promise.all(
      Array.from({ length: 70 }, () => p.socket.timeout(3000).emitWithAck('qa:like', { id: 'none' })),
    );
    expect(results.some((r) => !r.ok && r.error.includes('너무 빠르게'))).toBe(true);
  });

  it('서버를 껐다 켜도 같은 사람으로 이어서 한다', async () => {
    const dir = tempDir();
    const server = await launch(dir);
    const host = await hostOf(server);
    const { res } = await joinAs(server, '이어하기');
    if (!res.ok) throw new Error();
    await cmd(host, { type: 'next' });
    await until(() => server.game.phase === 'question');
    await cmd(host, { type: 'next' });
    await new Promise((r) => setTimeout(r, 80)); // 저장 대기
    for (const pr of open.splice(0)) pr.socket.disconnect();
    await servers.pop()!.close();

    const again = await launch(dir);
    expect(again.game.phase).toBe('locked');
    const back = await probe(again);
    const rejoin = (await back.socket.timeout(3000).emitWithAck('player:join', { token: res.token })) as JoinAck;
    expect(rejoin).toMatchObject({ ok: true, playerId: res.playerId, name: '이어하기' });
  });

  it('처음부터 다시 하면 모든 화면에 알리고 지난 열쇠는 쓸 수 없다', async () => {
    const server = await launch(tempDir());
    const host = await hostOf(server);
    const { p, res } = await joinAs(server, '지난판');
    if (!res.ok) throw new Error();
    await cmd(host, { type: 'reset' });
    await until(() => p.resets === 1);
    const stale = (await p.socket.timeout(3000).emitWithAck('player:join', { token: res.token })) as JoinAck;
    expect(stale).toMatchObject({ ok: false, code: 'expired' });
    expect(p.state?.sessionId).not.toBe(res.sessionId);
  });

  it('한 연결에서는 한 사람만 만들고, 판 전체 입장 속도에 한도가 있다', async () => {
    const server = await launch(tempDir(), QUIZ, { joinLimit: { count: 3, windowMs: 60_000 } });
    const { p, res } = await joinAs(server, '첫째');
    if (!res.ok) throw new Error();
    const second = (await p.socket.timeout(3000).emitWithAck('player:join', { name: '둘째인척' })) as JoinAck;
    expect(second).toMatchObject({ ok: false, error: '이미 입장했어요' });
    // 같은 사람으로 다시 붙는 것은 된다
    expect(await p.socket.timeout(3000).emitWithAck('player:join', { token: res.token })).toMatchObject({ ok: true, playerId: res.playerId });
    await joinAs(server, '둘째');
    await joinAs(server, '셋째');
    const fourth = await probe(server);
    const blocked = (await fourth.socket.timeout(3000).emitWithAck('player:join', { name: '넷째' })) as JoinAck;
    expect(blocked).toMatchObject({ ok: false, code: 'full' });
    expect(server.game.publicState(null).players.total).toBe(3);
  });

  it('진행자가 내보내면 그 폰은 입장 화면으로 돌아가고 지난 열쇠는 못 쓴다', async () => {
    const server = await launch(tempDir());
    const host = await hostOf(server);
    const { p, res } = await joinAs(server, '내보낼사람');
    if (!res.ok) throw new Error();
    expect(await cmd(host, { type: 'kick', playerId: res.playerId })).toEqual({ ok: true });
    await until(() => p.me === null);
    expect(await p.socket.timeout(3000).emitWithAck('player:join', { token: res.token })).toMatchObject({ ok: false, code: 'expired' });
    // 새 닉네임으로 다시 들어올 수는 있다
    expect(await p.socket.timeout(3000).emitWithAck('player:join', { name: '다시왔어요' })).toMatchObject({ ok: true });
  });

  it('진행자가 보던 단계와 다르면 넘기지 않는다', async () => {
    const server = await launch(tempDir());
    const host = await hostOf(server);
    const { p } = await joinAs(server, '혼자');
    await cmd(host, { type: 'next', expect: { phase: 'lobby', index: -1 } });
    await until(() => p.state?.phase === 'question');
    await p.socket.timeout(3000).emitWithAck('player:answer', { index: 0, choice: 'O' });
    await until(() => server.game.phase === 'locked');
    expect(await cmd(host, { type: 'next', expect: { phase: 'question', index: 0 } })).toMatchObject({ ok: false });
    expect(server.game.phase).toBe('locked');
  });

  it('서버 시계를 알려 준다', async () => {
    const server = await launch(tempDir());
    const p = await probe(server);
    const before = Date.now();
    const serverNow = await p.socket.timeout(3000).emitWithAck('time:sync');
    expect(serverNow).toBeGreaterThanOrEqual(before - 5);
    expect(serverNow).toBeLessThanOrEqual(Date.now() + 5);
  });

  it('무대·진행 주소 끝에 / 가 붙으면 / 없는 주소로 돌려보낸다', async () => {
    const dir = tempDir();
    const client = join(dir, 'client');
    mkdirSync(client);
    for (const f of ['index.html', 'stage.html', 'host.html']) writeFileSync(join(client, f), `<!doctype html><title>${f}</title>`);
    const server = await launch(dir, QUIZ, { clientDir: client });
    const stage = await fetch(`${server.url}/stage/`, { redirect: 'manual' });
    expect(stage.status).toBe(302);
    expect(stage.headers.get('location')).toBe('../stage');
    const host = await fetch(`${server.url}/host/?key=abc`, { redirect: 'manual' });
    expect(host.headers.get('location')).toBe('../host?key=abc');
    expect((await fetch(`${server.url}/stage`)).status).toBe(200);
    expect(await (await fetch(`${server.url}/`)).text()).toContain('index.html');
  });

  it('발표 덱은 이 PC에서 연 요청에만 /deck/ 으로 내주고, 무대는 같은 출처에서만 iframe으로 띄울 수 있다', async () => {
    const dir = tempDir();
    const client = join(dir, 'client');
    const deck = join(dir, 'deck');
    mkdirSync(client);
    mkdirSync(deck);
    for (const f of ['index.html', 'stage.html', 'host.html']) writeFileSync(join(client, f), `<!doctype html><title>${f}</title>`);
    writeFileSync(join(deck, 'index.html'), '<!doctype html><title>deck-page</title>');
    const server = await launch(dir, QUIZ, { clientDir: client, deckDir: deck });

    // 같은 출처의 덱만 무대를 띄울 수 있다(다른 사이트는 못 띄운다)
    expect((await fetch(`${server.url}/stage`)).headers.get('x-frame-options')).toBe('SAMEORIGIN');

    // /deck 은 상대 주소가 맞도록 /deck/ 으로 보낸다(Funnel 앞부분을 몰라도 되게 상대 주소로)
    const bare = await fetch(`${server.url}/deck?x=1`, { redirect: 'manual' });
    expect(bare.status).toBe(302);
    expect(bare.headers.get('location')).toBe('deck/?x=1');
    const page = await fetch(`${server.url}/deck/`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('deck-page');

    // Funnel 같은 프록시를 거친 요청(공개 주소)에는 덱을 내주지 않는다
    expect(await statusOf(server, '/deck/', { 'X-Forwarded-For': '203.0.113.9' })).toBe(404);
    expect(await statusOf(server, '/deck/', { 'X-Forwarded-Host': 'pc1.tail23f008.ts.net' })).toBe(404);
    expect(await statusOf(server, '/deck/', { Host: 'pc1.tail23f008.ts.net' })).toBe(404);
    expect(await statusOf(server, '/deck/', {})).toBe(200);
  });

  it('문제 파일을 다시 불러오고, 잘못된 파일은 이유를 알려 준다', async () => {
    const dir = tempDir();
    const server = await launch(dir);
    const host = await hostOf(server);
    writeFileSync(join(dir, 'quiz.json'), JSON.stringify({ ...QUIZ, questions: [{ text: '바뀐 문제', answer: 'O' }] }));
    expect(await cmd(host, { type: 'reload-quiz' })).toEqual({ ok: true });
    await until(() => host.host?.questions[0]?.text === '바뀐 문제');
    writeFileSync(join(dir, 'quiz.json'), '{ 깨진 json');
    const bad = await cmd(host, { type: 'reload-quiz' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain('JSON');
  });
});

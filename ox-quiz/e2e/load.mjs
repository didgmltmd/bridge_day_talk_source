// 많은 인원이 한꺼번에 들어와 동시에 답할 때 버티는지 본다.
// 사용: npm run build && node e2e/load.mjs [인원=200]

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const N = Number(process.argv[2] ?? 200);
const PORT = 18802;
const KEY = 'load-key';
const work = mkdtempSync(join(tmpdir(), 'oxq-load-'));
writeFileSync(
  join(work, 'quiz.json'),
  JSON.stringify({ title: '부하 시험', defaultTimeLimitSec: 10, questions: [{ text: '하나', answer: 'O' }, { text: '둘', answer: 'X' }] }),
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const url = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, ['dist/server/server/index.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(PORT), HOST_KEY: KEY, DATA_DIR: join(work, 'data'), QUIZ_FILE: join(work, 'quiz.json'), PUBLIC_URL: '', JOIN_LIMIT: String(N + 50) },
  stdio: 'ignore',
});

async function until(cond, timeout, what) {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > timeout) throw new Error(`${what}: ${timeout}ms 안에 끝나지 않음`);
    await sleep(10);
  }
  return Date.now() - start;
}

function client() {
  const s = io(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  const c = { s, state: null, me: null };
  s.on('state', (x) => (c.state = x));
  s.on('me', (x) => (c.me = x));
  return c;
}

let exitCode = 0;
try {
  // 서버가 켜질 때까지 기다린다. 끝내 안 켜지면 분명히 실패로 알린다
  let up = false;
  for (let i = 0; i < 300 && !up; i++) {
    try {
      up = (await fetch(`${url}/api/health`)).ok;
    } catch {
      /* 아직 안 켜짐 */
    }
    if (!up) await sleep(100);
  }
  if (!up) throw new Error('서버가 30초 안에 켜지지 않았어요');

  const host = client();
  await until(() => host.s.connected, 5000, '진행자 연결');
  await host.s.timeout(5000).emitWithAck('host:auth', { key: KEY });

  let t = Date.now();
  const players = Array.from({ length: N }, client);
  await until(() => players.every((p) => p.s.connected), 20000, '연결');
  const joins = await Promise.all(players.map((p, i) => p.s.timeout(10000).emitWithAck('player:join', { name: `p${i}` })));
  const failedJoins = joins.filter((j) => !j.ok);
  if (failedJoins.length) throw new Error(`입장 실패 ${failedJoins.length}건: ${[...new Set(failedJoins.map((j) => j.error))].join(' / ')}`);
  await until(() => players.every((p) => p.me && p.state?.players.online === N), 20000, '입장 반영');
  console.log(`  ✓ ${N}명 연결·입장 ${Date.now() - t}ms`);

  await host.s.timeout(5000).emitWithAck('host:command', { type: 'next' });
  await until(() => players.every((p) => p.state?.phase === 'question'), 10000, '문제 전파');
  t = Date.now();
  const acks = await Promise.all(players.map((p, i) => p.s.timeout(10000).emitWithAck('player:answer', { index: 0, choice: i % 3 ? 'O' : 'X' })));
  const ackMs = Date.now() - t;
  if (!acks.every((a) => a.ok)) throw new Error(`답 실패 ${acks.filter((a) => !a.ok).length}건`);
  const lockMs = await until(() => players.every((p) => p.state?.phase === 'locked'), 10000, '자동 마감 전파');
  const d = players[0].state.distribution;
  console.log(`  ✓ ${N}명 동시 응답: 모든 응답 확인 ${ackMs}ms, 그 뒤 전원 마감 화면 ${lockMs}ms, 분포 O ${d.O} / X ${d.X}`);

  t = Date.now();
  await host.s.timeout(5000).emitWithAck('host:command', { type: 'next' });
  await until(() => players.every((p) => p.me?.result), 10000, '정답 전파');
  console.log(`  ✓ 정답 공개가 ${N}명 모두에게 ${Date.now() - t}ms`);

  await host.s.timeout(5000).emitWithAck('host:command', { type: 'goto-qa' });
  await until(() => players.every((p) => p.state?.phase === 'qa'), 10000, '질문 받기 전파');
  const askers = players.slice(0, Math.min(60, N));
  await Promise.all(askers.map((p, i) => p.s.timeout(10000).emitWithAck('qa:ask', { text: `부하 시험 질문 ${i}번이에요`, anonymous: i % 2 === 0 })));
  await until(() => players[N - 1].state?.qa.total === askers.length, 10000, '질문 전파');
  const firstId = players[N - 1].state.qa.items[0].id;
  t = Date.now();
  await Promise.all(players.slice(askers.length).map((p) => p.s.timeout(10000).emitWithAck('qa:like', { id: firstId })));
  await until(() => players[0].state?.qa.items.find((q) => q.id === firstId)?.likes === N - askers.length, 10000, '공감 전파');
  console.log(`  ✓ 질문 ${askers.length}개 + 공감 ${N - askers.length}번 반영 ${Date.now() - t}ms`);

  const health = await (await fetch(`${url}/api/health`)).json();
  console.log(`  ✓ 서버 상태 ${JSON.stringify(health)}`);
  for (const p of players) p.s.disconnect();
  host.s.disconnect();
  console.log('\n부하 시험 통과\n');
} catch (err) {
  exitCode = 1;
  console.error(`\n  ✗ ${err.message}\n`);
} finally {
  server.kill();
  await sleep(300);
  rmSync(work, { recursive: true, force: true });
  process.exit(exitCode);
}

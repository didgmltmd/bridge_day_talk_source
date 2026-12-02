// 실행 진입점: npm start (빌드 뒤) 또는 npm run dev

import { randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIMITS } from '../shared/protocol.js';
import { startServer } from './app.js';

function findRoot(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, 'package.json')) && existsSync(join(dir, 'quiz.json'))) return dir;
    dir = dirname(dir);
  }
  return process.cwd();
}

/** .env 를 읽는다. 이미 있는 환경변수는 덮지 않는다 */
function loadDotEnv(file: string): void {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trimStart().startsWith('#')) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}

/** 휴대폰에서 치기 쉽게 헷갈리는 글자(0/o, 1/l/i)를 뺀 열쇠 */
function makeKey(length = 10): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let key = '';
  for (let i = 0; i < length; i++) key += alphabet[randomInt(alphabet.length)];
  return key;
}

function resolveHostKey(dataDir: string, envKey: string | undefined): { key: string; source: string } {
  if (envKey && envKey.trim()) return { key: envKey.trim(), source: '.env 의 HOST_KEY' };
  const file = join(dataDir, 'host-key.txt');
  if (existsSync(file)) {
    const saved = readFileSync(file, 'utf8').trim();
    if (saved) return { key: saved, source: file };
  }
  const key = makeKey();
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(file, `${key}\n`);
  return { key, source: `${file} (새로 만듦)` };
}

function normalizeUrl(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const url = new URL(raw.trim());
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    return url.toString();
  } catch {
    console.warn(`PUBLIC_URL 형식이 이상해서 쓰지 않아요: ${raw}`);
    return null;
  }
}

const root = findRoot();
loadDotEnv(join(root, '.env'));

const port = Number(process.env.PORT ?? 8799);
const dataDir = resolve(root, process.env.DATA_DIR ?? 'data');
const quizFile = resolve(root, process.env.QUIZ_FILE ?? 'quiz.json');
const publicUrl = normalizeUrl(process.env.PUBLIC_URL);
const { key: hostKey, source: keySource } = resolveHostKey(dataDir, process.env.HOST_KEY);
const clientDir = resolve(root, 'dist/client');
// 발표 덱 빌드본(../deck/dist). 이 PC에서 http://localhost:포트/deck/ 으로 열면 무대까지 한 화면으로 이어진다
const deckDir = resolve(root, process.env.DECK_DIR ?? '../deck/dist');

try {
  const server = await startServer({
    port,
    host: process.env.HOST ?? '127.0.0.1',
    hostKey,
    publicUrl,
    dataDir,
    quizFile,
    clientDir,
    deckDir,
    // 부하 시험처럼 한꺼번에 많이 들어오게 할 때만 늘린다
    joinLimit: Number(process.env.JOIN_LIMIT) > 0 ? { count: Number(process.env.JOIN_LIMIT), windowMs: LIMITS.joinWindowMs } : undefined,
  });
  const base = publicUrl ?? `${server.url}/`;
  console.log('');
  console.log('  BRIDGE DAY OX 퀴즈 서버가 켜졌어요');
  console.log(`  참가 주소   ${base}`);
  console.log(`  무대 화면   ${base}stage`);
  console.log(`  진행 콘솔   ${base}host`);
  console.log(`  진행 열쇠   ${hostKey}   (${keySource})`);
  if (existsSync(join(deckDir, 'index.html'))) console.log(`  발표 덱     ${server.url}/deck/   (이 PC에서만 열려요)`);
  if (!publicUrl) console.log('  (PUBLIC_URL 이 없어 QR이 이 PC 주소를 가리켜요. 외부에서 들어오려면 .env 에 넣으세요)');
  console.log('');

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await server.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());
} catch (err) {
  console.error(`\n서버를 켜지 못했어요.\n${(err as Error).message}\n`);
  process.exit(1);
}

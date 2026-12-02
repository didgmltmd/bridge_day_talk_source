// 진짜 퀴즈 서버와 진짜 무대로 '덱 마지막 장 → 무대 → 클리커 → 퀴즈 단계'가 이어지는지 본다(화면 캡처 없음).
// 발표 당일 순서 그대로: 퀴즈 서버가 덱도 내주고(http://127.0.0.1:포트/deck/), 진행 콘솔을 같은 브라우저·같은 주소로 한 번 열어 열쇠를 넣는다.
// 준비: ../ox-quiz 에서 npm run build, 이 폴더에서 npm run build
// 사용: npm run check:handoff

import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const quizRoot = join(root, '..', 'ox-quiz');
const PORT = 18811;
const KEY = 'handoff-check-key';
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const problems = [];
const errors = [];
const ok = (msg) => console.log(`  ✓ ${msg}`);
const fail = (msg) => problems.push(msg);

const serverEntry = join(quizRoot, 'dist/server/server/index.js');
if (!existsSync(serverEntry)) throw new Error('퀴즈 서버 빌드본이 없어요. ../ox-quiz 에서 npm run build 를 먼저 하세요');
if (!existsSync(join(root, 'dist/index.html'))) throw new Error('덱 빌드본이 없어요. npm run build 를 먼저 하세요');

const work = mkdtempSync(join(tmpdir(), 'deck-handoff-'));
copyFileSync(join(quizRoot, 'quiz.json'), join(work, 'quiz.json'));
const server = spawn(process.execPath, [serverEntry], {
  cwd: quizRoot,
  env: { ...process.env, PORT: String(PORT), HOST_KEY: KEY, DATA_DIR: join(work, 'data'), QUIZ_FILE: join(work, 'quiz.json'), PUBLIC_URL: '', DECK_DIR: join(root, 'dist') },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

const phase = async () => (await (await fetch(`${BASE}/api/health`)).json()).phase;

async function waitServer() {
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return;
    } catch {
      /* 아직 */
    }
    await sleep(100);
  }
  throw new Error(`퀴즈 서버가 켜지지 않았어요\n${serverLog}`);
}

async function until(fn, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await sleep(100);
  }
  return false;
}

let browser;
async function main() {
  await waitServer();
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'ko-KR' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`청중: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`청중: ${m.text()}`));

  // 1) 진행 콘솔을 같은 브라우저·같은 주소로 한 번 열어 열쇠를 넣는다
  await page.goto(`${BASE}/host?key=${KEY}`);
  const stored = await until(() => page.evaluate(() => Boolean(localStorage.getItem('oxq:hostKey'))), 5000);
  if (!stored) fail('진행 콘솔을 열었는데 열쇠가 저장되지 않았어요');

  // 2) 덱은 퀴즈 서버가 내준다(이 PC 주소)
  await page.goto(`${BASE}/deck/#/1/1`);
  await page.waitForSelector('[data-slide="cover"]');
  ok('퀴즈 서버가 내준 덱이 열림 (/deck/)');
  await page.keyboard.press('End');
  await sleep(1500);
  await page.keyboard.press('f');
  await sleep(600);
  const fullBefore = await page.evaluate(() => Boolean(document.fullscreenElement));

  // 3) 마지막 장에서 '다음' → 덱 안에 진짜 무대가 뜬다
  const lobby = await phase();
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('[data-stage="open"] iframe');
  const frame = page.frameLocator('iframe[title="OX 퀴즈 무대"]');
  await frame.locator('svg').first().waitFor({ timeout: 10000 });
  await sleep(1500); // 무대가 진행 열쇠로 인증할 시간
  const fullAfter = await page.evaluate(() => Boolean(document.fullscreenElement));
  if (lobby !== 'lobby') fail(`시작 단계가 lobby가 아니에요 (${lobby})`);
  if (fullBefore && !fullAfter) fail('무대를 띄우는 순간 전체 화면이 풀렸어요');
  ok(`덱 안에 진짜 무대(입장 QR)가 뜸${fullBefore ? ' · 전체 화면 유지' : ''}`);

  // 4) 클리커 '다음' → 퀴즈가 첫 문제로 넘어간다
  await page.keyboard.press('ArrowRight');
  const moved = await until(async () => (await phase()) === 'question', 5000);
  if (!moved) fail(`클리커 '다음'을 눌렀는데 퀴즈가 첫 문제로 안 넘어갔어요 (지금 ${await phase()})`);
  else ok("클리커 '다음' → 퀴즈가 첫 문제로 넘어감 (lobby → question)");

  // 5) '이전' → 마지막 장, 다시 '다음' → 무대. 무대를 오가도 퀴즈 단계는 그대로
  // 덱은 클리커가 같은 키를 겹쳐 보내는 것을 0.18초 동안 막으므로, 사람이 누르는 간격을 둔다
  await sleep(600);
  await page.keyboard.press('ArrowLeft');
  await page.waitForSelector('[data-stage="closed"]', { timeout: 3000 }).catch(() => fail("'이전'으로 무대가 닫히지 않았어요"));
  await sleep(700);
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('[data-stage="open"]', { timeout: 3000 }).catch(() => fail("다시 '다음'을 눌렀는데 무대가 안 떠요"));
  await sleep(1000);
  const still = await phase();
  if (still !== 'question') fail(`무대를 닫았다 다시 띄웠더니 퀴즈 단계가 바뀌었어요 (${still})`);
  else ok('마지막 장으로 돌아왔다가 다시 띄워도 퀴즈는 그대로 (question)');
}

let code = 0;
try {
  await main();
  console.log(`\n문제 ${problems.length}건 · 브라우저 오류 ${errors.length}건`);
  for (const p of problems) console.log(`  ✗ ${p}`);
  for (const e of new Set(errors)) console.log(`  ! ${e}`);
  if (problems.length || errors.length) code = 1;
} catch (err) {
  console.error(`\n  ✗ ${err.stack ?? err.message}`);
  code = 1;
} finally {
  await browser?.close().catch(() => undefined);
  server.kill();
  await sleep(300);
  rmSync(work, { recursive: true, force: true });
  process.exit(code);
}

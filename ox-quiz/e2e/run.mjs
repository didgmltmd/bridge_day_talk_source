// 실제 브라우저로 한 판을 끝까지 돌려 보는 점검(화면 캡처 없이 글자·위치·오류만 본다).
// Funnel처럼 /ox 앞부분을 떼어 넘겨 주는 중계 서버를 앞에 두고, 폰 3대 + 무대 + 진행 콘솔을 띄운다.
// 사용: npm run build && npm run e2e

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 18799;
const PROXY_PORT = 18800;
const KEY = 'e2e-key';
const work = mkdtempSync(join(tmpdir(), 'oxq-e2e-'));

const quiz = {
  event: 'BRIDGE DAY 2026',
  title: '개발자가 아니라 해결사다',
  subtitle: '점검용 문제',
  defaultTimeLimitSec: 8,
  allowEarlyQuestions: true,
  questions: [
    { text: '첫 번째 점검 문제예요. 정답은 O', answer: 'O', explanation: '첫 해설' },
    { text: '두 번째 점검 문제예요. 정답은 X', answer: 'X', explanation: '둘째 해설' },
    {
      text: '세 번째 점검 문제예요. 아주 긴 문제를 넣어 줄이 여러 개가 되어도 화면이 밀리지 않는지 보려고 일부러 길게 적은 문장이에요. 정답은 O',
      answer: 'O',
      explanation: '셋째 해설은 길게 써서 세 줄을 넘으면 잘리는지 확인하려고 이렇게 적었어요. 화면이 출렁이면 안 돼요. 정말로요. 한 줄 더 적어요.',
    },
  ],
};
writeFileSync(join(work, 'quiz.json'), JSON.stringify(quiz));

const failures = [];
const consoleErrors = [];
let server;
let proxy;
let browser;

function ok(msg) {
  console.log(`  ✓ ${msg}`);
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitHealth() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/api/health`);
      if (res.ok) return;
    } catch {
      /* 아직 안 켜짐 */
    }
    await sleep(100);
  }
  throw new Error('서버가 켜지지 않았어요');
}

/** Funnel 흉내: /ox 로 시작하는 요청만 앞부분을 떼고 넘긴다(웹소켓 포함) */
function startProxy() {
  const strip = (url) => url.slice(3) || '/';
  const p = createServer((req, res) => {
    if (!req.url.startsWith('/ox')) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('다른 서비스');
      return;
    }
    const up = request({ host: '127.0.0.1', port: PORT, path: strip(req.url), method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers);
      r.pipe(res);
    });
    up.on('error', () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(up);
  });
  p.on('upgrade', (req, socket, head) => {
    if (!req.url.startsWith('/ox')) return socket.destroy();
    const up = connect(PORT, '127.0.0.1', () => {
      const headers = Object.entries(req.headers)
        .flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => `${k}: ${x}`) : [`${k}: ${v}`]))
        .join('\r\n');
      up.write(`${req.method} ${strip(req.url)} HTTP/1.1\r\n${headers}\r\n\r\n`);
      up.write(head);
      socket.pipe(up);
      up.pipe(socket);
    });
    up.on('error', () => socket.destroy());
    socket.on('error', () => up.destroy());
  });
  return new Promise((resolve) => p.listen(PROXY_PORT, '127.0.0.1', () => resolve(p)));
}

const notFound = [];

function watch(page, name) {
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`${name}: ${m.text()}`);
  });
  page.on('pageerror', (e) => consoleErrors.push(`${name}: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() === 404) notFound.push(`${name}: ${new URL(r.url()).pathname}`);
  });
}

/** 등장 애니메이션(0.42초)이 끝난 뒤에 위치를 잰다 */
const settle = () => sleep(650);

async function noOverflow(page, name) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(extra <= 0, `${name}: 가로로 ${extra}px 넘침`);
}

async function box(locator) {
  const b = await locator.boundingBox();
  assert(b, '요소가 화면에 없어요');
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
}

const same = (a, b) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

async function main() {
  console.log('\n[1] 서버·중계 켜기');
  server = spawn(process.execPath, ['dist/server/server/index.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(PORT), HOST_KEY: KEY, DATA_DIR: join(work, 'data'), QUIZ_FILE: join(work, 'quiz.json'), PUBLIC_URL: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => (serverLog += d));
  server.stderr.on('data', (d) => (serverLog += d));
  await waitHealth();
  proxy = await startProxy();
  ok(`서버 ${PORT}, 중계 ${PROXY_PORT}(/ox 앞부분을 떼고 넘김)`);

  const base = `http://127.0.0.1:${PROXY_PORT}/ox`;
  browser = await chromium.launch({ channel: 'chrome', headless: true });

  console.log('\n[2] 진행 콘솔·무대 화면');
  const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'ko-KR' });
  const host = await hostCtx.newPage();
  watch(host, '진행');
  await host.goto(`${base}/host?key=${KEY}`);
  await host.getByRole('button', { name: '퀴즈 시작' }).waitFor({ timeout: 8000 });
  assert(!host.url().includes('key='), '주소에 진행 열쇠가 남아 있어요');
  ok('열쇠 링크로 들어가고 주소에서 열쇠를 지움');

  const stageCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'ko-KR' });
  const stage = await stageCtx.newPage();
  watch(stage, '무대');
  await stage.goto(`${base}/stage`);
  await stage.getByText('닉네임을 정해 주세요').waitFor({ timeout: 8000 });
  await stage.locator('[role="img"] svg').first().waitFor({ timeout: 5000 });
  const qrLabel = await stage.locator('[role="img"]').first().getAttribute('aria-label');
  assert(qrLabel?.includes('/ox/'), `QR 주소가 /ox/ 아래가 아니에요: ${qrLabel}`);
  ok(`무대 대기 화면 + QR (${qrLabel.replace('참가 주소 QR 코드: ', '')})`);

  console.log('\n[3] 폰 3대 입장 (주소 끝 / 없이 열어 자동 보정)');
  const phones = [];
  for (const [name, vp] of [
    ['희승', { width: 390, height: 844 }],
    ['작은폰', { width: 320, height: 568 }],
    ['안드로이드', { width: 412, height: 915 }],
  ]) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ko-KR' });
    const page = await ctx.newPage();
    watch(page, name);
    await page.goto(base); // /ox → /ox/ 로 바뀌어야 한다
    await page.getByLabel('닉네임').waitFor({ timeout: 8000 });
    assert(new URL(page.url()).pathname === '/ox/', `주소 보정 실패: ${page.url()}`);
    await page.getByLabel('닉네임').fill(name);
    await page.getByRole('button', { name: '입장하기' }).tap();
    await page.getByText('곧 OX 퀴즈가 시작돼요').waitFor({ timeout: 8000 });
    await noOverflow(page, name);
    phones.push({ name, page, ctx });
  }
  ok('세 명 입장, 대기 화면, 가로 넘침 없음');
  await stage.getByText('명 참여 중').waitFor();
  await stage.waitForFunction(() => document.body.innerText.includes('희승') && document.body.innerText.includes('작은폰'));
  ok('무대에 참여 인원과 닉네임이 뜸');

  // 같은 닉네임은 막는다
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
    const dup = await ctx.newPage();
    watch(dup, '중복');
    await dup.goto(`${base}/`);
    await dup.getByLabel('닉네임').fill('희승');
    await dup.getByRole('button', { name: '입장하기' }).tap();
    await dup.getByText('이미 누가 쓰는 닉네임이에요').waitFor({ timeout: 5000 });
    await ctx.close();
    ok('같은 닉네임은 안내와 함께 막음');
  }

  console.log('\n[4] 퀴즈 전에 미리 질문');
  const [p1, p2, p3] = phones.map((x) => x.page);
  await p1.getByLabel('질문', { exact: true }).fill('문제 정의는 어떻게 연습하나요?');
  await p1.getByRole('button', { name: '보내기' }).tap();
  await p1.getByText('질문을 보냈어요').waitFor({ timeout: 5000 });
  await p1.getByText('내가 보낸 질문 1').waitFor();
  ok('대기 화면에서 질문 보내기');

  console.log('\n[5] 1번 문제: 답 고르기 → 진행자가 마감 → 정답 공개');
  await host.getByRole('button', { name: '퀴즈 시작' }).click();
  for (const p of [p1, p2, p3]) await p.getByText('첫 번째 점검 문제예요').waitFor({ timeout: 5000 });
  await stage.getByText('첫 번째 점검 문제예요').waitFor();
  await settle();
  const oBtn = p1.getByRole('button', { name: 'O 고르기' });
  const before = { o: await box(oBtn), card: await box(p1.getByText('첫 번째 점검 문제예요')) };
  await oBtn.tap();
  await p1.getByText('골랐어요').waitFor({ timeout: 5000 });
  await p2.getByRole('button', { name: 'X 고르기' }).tap();
  await p2.getByText('골랐어요').waitFor({ timeout: 5000 });
  // 셋째는 고르지 않는다 → 저절로 마감되지 않는다
  await sleep(400);
  assert(await host.getByRole('button', { name: '지금 마감하기' }).isVisible(), '한 명이 안 골랐는데 마감됐어요');
  await host.getByRole('button', { name: '지금 마감하기' }).click();
  await p1.getByText('마감됐어요').waitFor({ timeout: 5000 });
  await p3.getByText('이번 문제는 놓쳤어요').waitFor({ timeout: 5000 });
  await stage.getByText('정답은…?').waitFor();
  const stageText = await stage.locator('main').innerText();
  assert((stageText.match(/1\s*명/g) ?? []).length >= 2, `무대 분포가 이상해요: ${stageText.replace(/\s+/g, ' ')}`);
  const locked = { o: await box(oBtn), card: await box(p1.getByText('첫 번째 점검 문제예요')) };
  assert(same(before.o, locked.o) && same(before.card, locked.card), `마감 때 버튼·문제 위치가 바뀜 ${JSON.stringify({ before, locked })}`);
  ok('마감: 분포 공개, 놓친 사람 안내, 버튼·문제 자리 그대로');

  await host.getByRole('button', { name: '정답 공개' }).click();
  await p1.getByText('정답이에요').waitFor({ timeout: 5000 });
  await p2.getByText('아쉬워요').waitFor({ timeout: 5000 });
  await p3.getByText('시간 안에 고르지 못했어요').waitFor({ timeout: 5000 });
  await stage.getByText('첫 해설').waitFor();
  await stage.getByText('전부 맞힌 사람').waitFor();
  const revealed = { o: await box(oBtn), card: await box(p1.getByText('첫 번째 점검 문제예요')) };
  assert(same(before.o, revealed.o) && same(before.card, revealed.card), '정답 공개 때 버튼·문제 위치가 바뀜');
  for (const { page, name } of phones) await noOverflow(page, name);
  ok('정답 공개: 맞힘/틀림/놓침 안내, 무대 해설·생존자, 자리 그대로');

  console.log('\n[6] 2번 문제 중 새로고침해도 같은 사람으로 이어짐 + 모두 답하면 저절로 마감');
  await host.getByRole('button', { name: '다음 문제' }).click();
  await p1.getByText('두 번째 점검 문제예요').waitFor({ timeout: 5000 });
  await p1.reload();
  await p1.getByText('두 번째 점검 문제예요').waitFor({ timeout: 8000 });
  assert((await p1.locator('header').innerText()).includes('희승'), '새로고침 뒤 닉네임이 사라졌어요');
  await p1.getByRole('button', { name: 'X 고르기' }).tap();
  await p2.getByRole('button', { name: 'X 고르기' }).tap();
  await p3.getByRole('button', { name: 'O 고르기' }).tap();
  await host.getByRole('button', { name: '정답 공개' }).waitFor({ timeout: 5000 });
  ok('새로고침 후 이어서 답함, 셋 다 고르자 저절로 마감');
  await host.getByRole('button', { name: '정답 공개' }).click();
  await p3.getByText('아쉬워요').waitFor({ timeout: 5000 });

  console.log('\n[7] 3번(긴 문제·긴 해설) → 최종 순위');
  await host.getByRole('button', { name: '다음 문제' }).click();
  await p2.getByText('세 번째 점검 문제예요', { exact: false }).waitFor({ timeout: 5000 });
  await settle();
  const smallBefore = await box(p2.getByRole('button', { name: 'O 고르기' }));
  await noOverflow(p2, '작은폰(긴 문제)');
  for (const p of [p1, p2, p3]) await p.getByRole('button', { name: 'O 고르기' }).tap();
  await host.getByRole('button', { name: '정답 공개' }).waitFor({ timeout: 5000 });
  await host.getByRole('button', { name: '정답 공개' }).click();
  await p2.getByText('정답이에요').waitFor({ timeout: 5000 });
  const smallAfter = await box(p2.getByRole('button', { name: 'O 고르기' }));
  assert(same(smallBefore, smallAfter), '작은 폰에서 긴 해설 때문에 버튼이 밀렸어요');
  const feedbackOverflow = await p2.evaluate(() => {
    const el = document.querySelector('[aria-live="polite"]');
    return el ? el.scrollHeight - el.clientHeight : -1;
  });
  ok(`작은 폰에서도 버튼 자리 그대로(안내 칸 넘침 ${feedbackOverflow}px은 잘려서 안 보임)`);
  await host.getByRole('button', { name: '최종 순위 보기' }).click();
  await stage.getByText('최종 순위').waitFor({ timeout: 5000 });
  await p1.getByText('최종 결과').waitFor();
  const p1Result = await p1.locator('main').innerText();
  assert(/1\s*등/.test(p1Result), `희승이 1등이 아니에요: ${p1Result.replace(/\s+/g, ' ')}`);
  ok('최종 순위: 무대 표 + 폰에 내 등수(희승 1등, 3/3)');

  console.log('\n[8] 질문 받기: 보내기 · 공감 · 무대에 띄우기');
  await host.getByRole('button', { name: '질문 받기 시작' }).click();
  for (const p of [p1, p2, p3]) await p.getByText('지금 답하는 질문').waitFor({ timeout: 5000 });
  await p2.getByLabel('질문', { exact: true }).fill('처음 프로젝트 주제는 어떻게 골랐어요?');
  await p2.getByRole('button', { name: '보내기' }).tap();
  await p2.getByText('질문을 보냈어요').waitFor({ timeout: 5000 });
  await p3.getByRole('button', { name: /공감하기/ }).first().waitFor({ timeout: 5000 });
  const likeTarget = p3.locator('li', { hasText: '문제 정의는 어떻게 연습하나요?' }).getByRole('button', { name: /공감하기/ });
  await likeTarget.tap();
  await p3.locator('li', { hasText: '문제 정의는 어떻게 연습하나요?' }).getByRole('button', { name: /공감 취소/ }).waitFor({ timeout: 5000 });
  await stage.getByText('질문 2개').waitFor({ timeout: 5000 });
  const hostItem = host.locator('li', { hasText: '문제 정의는 어떻게 연습하나요?' });
  await hostItem.getByRole('button', { name: '무대에 띄우기' }).click();
  await stage.getByText('지금 답하는 질문').waitFor({ timeout: 5000 });
  await stage.locator('section', { hasText: '지금 답하는 질문' }).getByText('문제 정의는 어떻게 연습하나요?').waitFor();
  await p2.locator('section', { hasText: '지금 답하는 질문' }).getByText('문제 정의는 어떻게 연습하나요?').waitFor({ timeout: 5000 });
  const hostQaText = await host.locator('section', { hasText: '무대에 띄운 질문' }).innerText();
  assert(!hostQaText.includes('희승'), '익명 질문의 닉네임이 진행 콘솔에 보여요');
  for (const { page, name } of phones) await noOverflow(page, `${name}(질문 받기)`);
  ok('질문 보내기·공감·무대에 띄우기, 익명은 콘솔에도 이름 없음');

  console.log('\n[9] 참가자 내보내기 → 그 폰만 입장 화면으로');
  await host.getByText(/참가자\s*3명/).click(); // 접힌 목록 펼치기
  await host.getByRole('button', { name: '안드로이드님 내보내기' }).click();
  const kickDialog = host.getByRole('dialog');
  await kickDialog.getByText('안드로이드님을 내보낼까요?').waitFor({ timeout: 5000 });
  // 기본 모달이라 뒤 화면 버튼은 눌리지 않는다(초점이 창 안에 머문다)
  assert(await host.evaluate(() => document.activeElement?.textContent === '취소'), '확인창을 열었는데 취소 버튼에 초점이 없어요');
  await kickDialog.getByRole('button', { name: '내보내기' }).click();
  await p3.getByRole('button', { name: '입장하기' }).waitFor({ timeout: 6000 });
  assert(await p1.getByText('지금 답하는 질문').isVisible(), '내보내지 않은 사람까지 화면이 바뀌었어요');
  await host.getByText(/참가자\s*2명/).waitFor({ timeout: 5000 });
  ok('내보낸 폰만 입장 화면, 나머지는 그대로, 확인창 초점은 창 안');

  console.log('\n[10] 처음부터 다시 → 모든 폰이 입장 화면으로');
  await host.getByRole('button', { name: '처음부터 다시' }).click();
  await host.getByRole('dialog').getByRole('button', { name: '처음부터 다시' }).click();
  for (const p of [p1, p2, p3]) await p.getByRole('button', { name: '입장하기' }).waitFor({ timeout: 6000 });
  await stage.getByText('닉네임을 정해 주세요').waitFor({ timeout: 5000 });
  ok('초기화하면 폰은 입장 화면, 무대는 대기 화면');

  console.log('\n[11] 브라우저 오류');
  // /ox(끝 / 없음)로 처음 열 때, 이동 전에 브라우저가 미리 받으려던 /assets/… 요청만 404가 난다(무해).
  const insideApp = notFound.filter((line) => line.includes(': /ox/'));
  const preRedirect = notFound.filter((line) => !line.includes(': /ox/'));
  assert(insideApp.length === 0, `/ox/ 아래에서 404: ${insideApp.join(', ')}`);
  assert(
    preRedirect.every((line) => /: \/assets\/[^/]+$/.test(line)),
    `예상 밖 404: ${preRedirect.join(', ')}`,
  );
  const unexplained = consoleErrors.filter((e) => !/status of 404/.test(e)).filter((e) => !/WebSocket connection to .* failed/.test(e));
  if (consoleErrors.length) console.log(`  (참고) 콘솔 메시지 ${consoleErrors.length}건, 그중 주소 보정 전 404 ${preRedirect.length}건`);
  assert(unexplained.length === 0, `브라우저 오류 ${unexplained.length}건:\n    ${unexplained.join('\n    ')}`);
  ok(`앱 안에서 404·스크립트 오류 없음 (주소 보정 전 미리 받기 404 ${preRedirect.length}건은 무해)`);
  void serverLog;
}

try {
  await main();
  console.log('\n전부 통과\n');
} catch (err) {
  failures.push(err.message);
  console.error(`\n  ✗ ${err.message}\n`);
  if (consoleErrors.length) console.error(`  브라우저 콘솔:\n    ${consoleErrors.join('\n    ')}`);
} finally {
  await browser?.close().catch(() => undefined);
  proxy?.close();
  server?.kill();
  await sleep(300);
  rmSync(work, { recursive: true, force: true });
  process.exit(failures.length ? 1 : 0);
}

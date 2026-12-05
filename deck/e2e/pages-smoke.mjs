// 공개본이 발표용으로만 남았는지 실제 Chrome으로 처음부터 끝까지 넘겨 본다. 화면 캡처는 하지 않는다.
//   npm run build:pages && node e2e/pages-smoke.mjs
//   node e2e/pages-smoke.mjs https://didgmltmd.github.io/bridge_day_talk/   배포된 공개본을 볼 때
// 보는 것: 석유한잔·OX 퀴즈가 어느 장에도 안 보이나, 마지막 장(신입생에게)에서 멈추나, 발표자 창에 메모 칸이 없나, 실패한 요청이 없나.
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const port = 5199;
const live = process.argv[2];
const server = live ? null : spawn('npx', ['vite', 'preview', '--mode', 'pages', '--outDir', 'dist-pages', '--port', String(port), '--strictPort'], { shell: true, stdio: 'ignore' });
const url = live ?? `http://localhost:${port}/`;
const BANNED = ['석유한잔', '금호', 'OX 퀴즈', '퀴즈', '폰으로 찍고'];
let ok = true;
const fail = (m) => { ok = false; console.error('실패:', m); };
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(url)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const bad = [];
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  page.on('pageerror', (e) => bad.push(`오류 ${e.message}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  // 처음부터 한 동작씩 넘기며 모든 장의 글을 본다. 주소(#/장/동작)가 더 안 바뀌면 끝
  let prev = '';
  let moves = 0;
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const text = await page.locator('body').innerText();
    for (const w of BANNED) if (text.includes(w)) seen.add(`${w} (${page.url().split('#')[1]})`);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(450);
    const now = page.url();
    if (now === prev) break;
    prev = now;
    moves++;
  }
  await page.waitForTimeout(1200);
  const last = await page.locator('body').innerText();
  for (const s of seen) fail(`보이면 안 되는 글: ${s}`);
  if (!page.url().startsWith(url)) fail(`다른 주소로 이동함: ${page.url()}`);
  if (await page.locator('iframe').count()) fail('퀴즈 무대 iframe이 생김');
  if (!last.includes('신입생에게')) fail('마지막 장이 신입생에게가 아님');

  // 전체 보기(O)에도 석유한잔·퀴즈 장이 없어야 한다
  await page.keyboard.press('o');
  await page.waitForTimeout(800);
  const overview = await page.locator('body').innerText();
  for (const w of BANNED) if (overview.includes(w)) fail(`전체 보기에 보임: ${w}`);
  await page.keyboard.press('Escape');

  // 발표자 창: 메모 칸이 없어야 한다
  const [pres] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('p')]);
  await pres.waitForLoadState('networkidle');
  if ((await pres.locator('body').innerText()).includes('메모')) fail('발표자 창에 메모 칸이 보임');

  if (bad.length) { fail('요청·오류'); for (const b of bad) console.error('  ', b); }
  console.log(ok ? `통과: 동작 ${moves}개를 끝까지 넘김 · 석유한잔·OX 퀴즈·메모 없음 · 마지막 장 신입생에게 · 실패 요청 0` : '실패');
  await browser.close();
} finally {
  // 미리보기 서버를 자식 프로세스까지 끝낸다(남으면 다음 실행이 막힌다)
  if (!server) { /* 배포본: 띄운 서버 없음 */ }
  else if (process.platform === 'win32') {
    try { execFileSync('taskkill', ['/pid', String(server.pid), '/t', '/f'], { stdio: 'ignore' }); } catch {}
  } else server.kill();
}
process.exit(ok ? 0 : 1);

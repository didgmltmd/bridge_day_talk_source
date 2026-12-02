// 공개본(dist-pages)이 퀴즈 없이 끝까지 넘어가는지, 그림이 다 뜨는지 본다. 화면 캡처는 하지 않는다.
//   npm run build:pages && node e2e/pages-smoke.mjs
//   node e2e/pages-smoke.mjs https://didgmltmd.github.io/bridge_day_talk/   배포된 공개본을 볼 때
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const port = 5199;
const live = process.argv[2];
const server = live ? null : spawn('npx', ['vite', 'preview', '--mode', 'pages', '--outDir', 'dist-pages', '--port', String(port), '--strictPort'], { shell: true, stdio: 'ignore' });
const url = live ?? `http://localhost:${port}/`;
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
  const total = await page.evaluate(() => document.title);
  // 그림 파일이 모두 공개본에 들어 있나
  const { readdirSync } = await import('node:fs');
  for (const dir of readdirSync('public/assets')) for (const f of readdirSync(`public/assets/${dir}`)) {
    const r = await fetch(`${url}assets/${dir}/${f}`);
    if (!r.ok) bad.push(`${r.status} assets/${dir}/${f}`);
  }
  // 마지막 장으로 가서 끝까지 넘긴 뒤 몇 번 더 '다음'
  await page.keyboard.press('End');
  await page.waitForTimeout(1500);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); }
  await page.waitForTimeout(1500);
  const href = page.url();
  if (!href.startsWith(url)) fail(`마지막 장 뒤에 다른 주소로 이동함: ${href}`);
  if (await page.locator('iframe').count()) fail('퀴즈 무대 iframe이 생김');
  const body = await page.locator('body').innerText();
  if (!body.includes('OX 퀴즈')) fail('마지막 장(OX 퀴즈)에 도착하지 못함');
  if (/ts\.net|닉네임을 정해/.test(body)) fail('QR 안내가 보임');
  // 발표자 창: 메모 칸이 없어야 한다
  const [pres] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('p')]);
  await pres.waitForLoadState('networkidle');
  if ((await pres.locator('body').innerText()).includes('메모')) fail('발표자 창에 메모 칸이 보임');
  if (bad.length) { fail('요청·오류'); for (const b of bad) console.error('  ', b); }
  console.log(ok ? `통과: ${total} · 끝까지 넘김, 이동·무대·QR 없음, 실패 요청 0` : '실패');
  await browser.close();
} finally {
  // 미리보기 서버를 자식 프로세스까지 끝낸다(남으면 다음 실행이 막힌다)
  if (!server) { /* 배포본: 띄운 서버 없음 */ }
  else if (process.platform === 'win32') {
    try { execFileSync('taskkill', ['/pid', String(server.pid), '/t', '/f'], { stdio: 'ignore' }); } catch {}
  } else server.kill();
}
process.exit(ok ? 0 : 1);

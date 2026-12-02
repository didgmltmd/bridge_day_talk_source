// 실제 Chrome으로 모든 장·동작을 넘겨 보는 점검. 화면 캡처 없이 DOM으로 위치·글자·오류만 잰다.
// 사용: npm run build && npm run check
//
// 문제(하나라도 있으면 실패)
//  - 안전 여백(판 가장자리 2rem) 밖으로 나간 글자·그림: 프로젝터가 가장자리를 잘라도 보이게
//  - 머리글·4단계 띠·쪽 번호와 겹친 본문
//  - 상자에 잘린 글자(줄임표, 줄 수 제한, 높이 넘침)
//  - 강조 표기(*)가 글자로 새어 나온 곳
//  - 1.2rem보다 작은 글자 중 일부러 작게 둔 표시(data-fine-print)가 없는 것, 그리고 1rem보다 작은 글자
//  - 못 불러온 그림, 브라우저 오류, 실패한 요청
//  - 무대 연결: 같은 출처면 전체 화면을 유지한 채 무대를 띄우고 '다음'을 건네는지, 발표자 창과 화면 가림·위치가 맞는지,
//    다른 출처면 무대로 이동했다가 뒤로 가기로 돌아왔을 때 덮개가 걷히는지
// 참고(사람이 보고 판단)
//  - 서로 겹친 글자·그림. 일부러 겹친 것은 data-overlay 안에 둔다

import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}/`;
const QUIZ_HOST = 'https://pc1.tail23f008.ts.net';
const VIEWPORTS = [
  { name: '1920×1080', width: 1920, height: 1080 },
  { name: '1280×800', width: 1280, height: 800 },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 같은 출처 무대 흉내: 클리커 키(→ Space PageDown)를 받은 횟수를 #n 에 적는다. 진짜 무대처럼 입력 칸이면 무시한다
const FAKE_STAGE = `<!doctype html><html lang="ko"><meta charset="utf-8"><body style="background:#060b17;color:#fff">
<p id="n">0</p><script>
let n = 0;
window.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== ' ' && e.key !== 'PageDown') return;
  const t = e.target;
  if (t && t.closest && t.closest('input, textarea')) return;
  n++;
  document.getElementById('n').textContent = String(n);
});
</script></body></html>`;

// Windows에서 localhost가 IPv6(::1)로만 붙는 일이 있어 주소를 못 박는다
const preview = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  cwd: root,
  stdio: 'ignore',
});

const problems = new Map(); // 같은 내용은 한 번만 적는다
const notes = new Map();
const errors = [];
let browser;

const problem = (key, msg) => problems.set(key, msg);
const ok = (msg) => console.log(`  ✓ ${msg}`);

async function waitServer() {
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      /* 아직 */
    }
    await sleep(100);
  }
  throw new Error('미리보기 서버가 켜지지 않았어요');
}

function watch(page, who) {
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // 실패한 요청은 아래 response에서 주소와 함께 적는다
    if (m.text().startsWith('Failed to load resource')) return;
    errors.push(`${who}: ${m.text()}`);
  });
  page.on('response', (r) => r.status() >= 400 && errors.push(`${who}: ${r.status()} ${r.url()}`));
  page.on('requestfailed', (r) => !r.url().startsWith(QUIZ_HOST) && errors.push(`${who}: 요청 실패 ${r.url()} (${r.failure()?.errorText})`));
}

/** 지금 장의 글자·그림 위치와 투명도. 변하지 않을 때까지 기다리는 데 쓴다 */
function signature() {
  const slides = document.querySelectorAll('[data-slide]');
  const slide = slides[slides.length - 1];
  if (!slide) return 'none';
  const parts = [slides.length];
  const opacity = (el) => {
    let o = 1;
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return Math.round(o * 10);
  };
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(t);
    const r = range.getBoundingClientRect();
    parts.push(Math.round(r.left), Math.round(r.top), Math.round(r.width), opacity(t.parentElement));
  }
  for (const img of slide.querySelectorAll('img')) {
    const r = img.getBoundingClientRect();
    parts.push(Math.round(r.left), Math.round(r.top), Math.round(r.width), opacity(img));
  }
  return parts.join(',');
}

async function settle(page) {
  await sleep(900);
  let prev = await page.evaluate(signature);
  for (let i = 0; i < 24; i++) {
    await sleep(250);
    const now = await page.evaluate(signature);
    if (now === prev) return;
    prev = now;
  }
}

/** 지금 장을 잰다(브라우저 안에서 돈다) */
function measure() {
  const canvas = document.querySelector('.deck-canvas');
  const cr = canvas.getBoundingClientRect();
  const rem = cr.width / 120;
  const slides = document.querySelectorAll('[data-slide]');
  const slide = slides[slides.length - 1];
  const at = (b) => `[${Math.round(((b.l - cr.left) / rem) * 16)},${Math.round(((b.t - cr.top) / rem) * 16)}]`;

  const hidden = (el) => {
    let o = 1;
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') return true;
      o *= Number(cs.opacity);
    }
    return o < 0.15;
  };

  // 넘침을 자르는 조상에 맞춰 보이는 부분만 남긴다. cut이면 일부가 잘려 보인다는 뜻
  const clip = (el, b0) => {
    let b = b0;
    let cut = false;
    for (let n = el.parentElement; n && n !== canvas; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const p = n.getBoundingClientRect();
      const nb = { l: Math.max(b.l, p.left), t: Math.max(b.t, p.top), r: Math.min(b.r, p.right), b: Math.min(b.b, p.bottom) };
      if (nb.r - nb.l < 1 || nb.b - nb.t < 1) return { box: null, cut: false };
      if (nb.l > b.l + 2 || nb.t > b.t + 2 || nb.r < b.r - 2 || nb.b < b.b - 2) cut = true;
      b = nb;
    }
    return { box: b, cut };
  };

  const out = { id: slide.dataset.slide, step: Number(slide.dataset.step), outside: [], chrome: [], cut: [], images: [], overlaps: [], leaks: [], small: [] };

  // 글자 크기: 1.2rem 미만은 일부러 작게 둔 표시가 있어야 하고, 1rem 미만은 어디서도 안 된다(고정 요소 포함)
  const sizeCheck = (el, label) => {
    const size = parseFloat(getComputedStyle(el).fontSize) / rem;
    if (size < 0.999) out.small.push(`${label} (${size.toFixed(2)}rem, 1rem 미만)`);
    else if (size < 1.199 && !el.closest('[data-fine-print]')) out.small.push(`${label} (${size.toFixed(2)}rem, 표시 없음)`);
  };

  // 글자는 줄마다 글리프가 차지하는 몸통(위아래 12%를 뺀 높이)으로 잰다
  const inks = [];
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    if (hidden(el)) continue;
    const label = t.textContent.trim().slice(0, 26);
    if (t.textContent.includes('*')) out.leaks.push(label);
    sizeCheck(el, label);
    const range = document.createRange();
    range.selectNodeContents(t);
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < 2) continue;
      const trim = r.height * 0.12;
      const { box, cut } = clip(el, { l: r.left, t: r.top + trim, r: r.right, b: r.bottom - trim });
      if (box) inks.push({ el, box, cut, img: false, label });
    }
  }
  for (const img of slide.querySelectorAll('img')) {
    if (hidden(img)) continue;
    const r = img.getBoundingClientRect();
    if (r.width < 2) continue;
    const { box } = clip(img, { l: r.left, t: r.top, r: r.right, b: r.bottom });
    if (box) inks.push({ el: img, box, cut: false, img: true, label: `그림 ${img.getAttribute('alt')}` });
  }

  const S = 2 * rem;
  for (const k of inks) {
    const b = k.box;
    if (b.l < cr.left + S - 1 || b.t < cr.top + S - 1 || b.r > cr.right - S + 1 || b.b > cr.bottom - S + 1) out.outside.push(`${k.label} ${at(b)}`);
    if (k.cut) out.cut.push(k.label);
  }
  for (const el of slide.querySelectorAll('.truncate, [class*="line-clamp"]')) {
    if (hidden(el)) continue;
    const over = el.classList.contains('truncate') ? el.scrollWidth > el.clientWidth + 1 : el.scrollHeight > el.clientHeight + 1;
    if (over) out.cut.push(el.textContent.trim().slice(0, 26));
  }

  const hit = (a, b, m = 3) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > m && Math.min(a.b, b.b) - Math.max(a.t, b.t) > m;
  const chromeEls = [...canvas.querySelectorAll('[data-chrome]')].filter((c) => !c.closest('[data-slide]') && !hidden(c));
  const chrome = chromeEls.map((c) => {
    const r = c.getBoundingClientRect();
    return { name: c.dataset.chrome, box: { l: r.left, t: r.top, r: r.right, b: r.bottom } };
  });
  for (const k of inks) for (const c of chrome) if (hit(k.box, c.box, 1)) out.chrome.push(`${c.name} ↔ ${k.label}`);
  for (const c of chromeEls) {
    const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) if (t.textContent.trim() && !hidden(t.parentElement)) sizeCheck(t.parentElement, `${c.dataset.chrome}: ${t.textContent.trim().slice(0, 20)}`);
  }

  const overlay = (el) => !!el.closest('[data-overlay]');
  for (let i = 0; i < inks.length; i++) {
    for (let j = i + 1; j < inks.length; j++) {
      const a = inks[i];
      const b = inks[j];
      if (a.img && b.img) continue;
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (overlay(a.el) || overlay(b.el)) continue;
      if (hit(a.box, b.box)) out.overlaps.push(`"${a.label}" ↔ "${b.label}"`);
    }
  }

  for (const img of slide.querySelectorAll('img')) {
    if (!img.complete || img.naturalWidth === 0) out.images.push(img.getAttribute('src'));
  }
  return out;
}

const current = (page) =>
  page.evaluate(() => {
    const s = [...document.querySelectorAll('[data-slide]')].pop();
    return `${s.dataset.slide}#${s.dataset.step}`;
  });

/** 처음부터 끝까지 한 동작씩 넘기며 잰다 */
async function walk(ctx, vp) {
  const page = await ctx.newPage();
  watch(page, `청중 ${vp.name}`);
  await page.goto(`${BASE}#/1/1`);
  await page.waitForSelector('[data-slide="cover"]');

  const seen = [];
  let last = '';
  for (let guard = 0; guard < 200; guard++) {
    await settle(page);
    const r = await page.evaluate(measure);
    const key = `${r.id}#${r.step}`;
    if (key === last) break;
    last = key;
    seen.push(key);
    const where = `${r.id} 동작 ${r.step + 1}`;
    for (const o of r.outside) problem(`${vp.name}|${r.id}|밖|${o.split(' [')[0]}`, `${vp.name} ${where}: 안전 여백 밖 ${o}`);
    for (const o of r.chrome) problem(`${vp.name}|${r.id}|띠|${o}`, `${vp.name} ${where}: 고정 요소와 겹침 ${o}`);
    for (const o of r.cut) problem(`${vp.name}|${r.id}|잘림|${o}`, `${vp.name} ${where}: 잘린 글자 "${o}"`);
    for (const o of r.leaks) problem(`${r.id}|별표|${o}`, `${where}: 강조 표기(*)가 글자로 보임 "${o}"`);
    for (const o of r.small) problem(`${r.id}|작은|${o}`, `${where}: 작은 글자 ${o}`);
    for (const s of r.images) problem(`${vp.name}|그림|${s}`, `${vp.name} ${where}: 그림을 못 불러옴 ${s}`);
    for (const o of r.overlaps) notes.set(`${r.id}|${o}`, `${where}: 겹침 ${o}`);
    if (r.id === 'quiz' && r.step === 1) break;
    await page.keyboard.press('ArrowRight');
  }
  ok(`${vp.name}: 동작 ${seen.length}개 (${seen[0]} → ${seen[seen.length - 1]})`);
  return { page, seen };
}

/** 같은 출처 무대: 덱 안 iframe으로 띄우고, 전체 화면 유지·'다음' 건네기·발표자 창 맞추기를 본다 */
async function embeddedStage() {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'ko-KR' });
  await ctx.route(`${BASE}fake-stage`, (route) => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: FAKE_STAGE }));
  const page = await ctx.newPage();
  watch(page, '청중(같은 출처 무대)');
  await page.goto(`${BASE}?stage=/fake-stage#/1/1`);
  await page.waitForSelector('[data-slide="cover"]');
  await page.keyboard.press('End');
  await sleep(1200);
  await page.keyboard.press('f');
  await sleep(600);
  const fullBefore = await page.evaluate(() => Boolean(document.fullscreenElement));

  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('[data-stage="open"] iframe');
  const frame = page.frameLocator('iframe[title="OX 퀴즈 무대"]');
  await frame.locator('#n').waitFor();
  await sleep(900);
  const fullAfter = await page.evaluate(() => Boolean(document.fullscreenElement));
  if (!fullBefore) notes.set('전체화면', '헤드리스 Chrome에서 전체 화면을 켜지 못해 유지 여부는 재지 못했어요');
  else if (!fullAfter) problem('전체화면', '무대를 띄우는 순간 전체 화면이 풀렸어요');
  else ok('무대를 띄워도 전체 화면이 유지됨');

  const count = () => frame.locator('#n').textContent();
  /** 무대가 받은 횟수가 want가 될 때까지 기다린다(창 사이 메시지는 바로 오지 않을 수 있다) */
  const reach = async (want, ms = 3000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if ((await count()) === want) return true;
      await sleep(100);
    }
    return false;
  };
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('ArrowRight');
    await sleep(350);
  }
  if ((await count()) !== '2') problem('건네기', `청중 화면에서 '다음' 2번 → 무대가 받은 횟수 ${await count()}`);
  else ok("청중 화면의 '다음'이 무대로 건너감 (2번)");

  // 해시 없이 연 발표자 창도 먼저 열린 창의 상태(무대 표시 중)를 따른다
  const presenter = await ctx.newPage();
  watch(presenter, '발표자(같은 출처 무대)');
  await presenter.goto(`${BASE}?stage=/fake-stage&presenter`);
  await presenter.waitForSelector('text=OX 퀴즈 무대', { timeout: 4000 }).catch(() => problem('인사', '새로 연 발표자 창이 청중 화면 상태(무대 표시 중)를 따라오지 않았어요'));
  await presenter.keyboard.press('ArrowRight');
  if (!(await reach('3'))) problem('발표자건네기', `발표자 창의 '다음' → 무대가 받은 횟수 ${await count()} (3이어야 함)`);
  else ok("새로 연 발표자 창이 상태를 따라오고, 거기서 누른 '다음'도 무대로 건너감");

  await presenter.keyboard.press('b');
  const blackOn = await page.waitForSelector('[data-black]', { timeout: 2000 }).then(() => true, () => false);
  await presenter.keyboard.press('b');
  const blackOff = await page.waitForSelector('[data-black]', { state: 'detached', timeout: 2000 }).then(() => true, () => false);
  if (!blackOn || !blackOff) problem('가림', `발표자 창의 B가 청중 화면에 안 맞음 (켜짐 ${blackOn}, 꺼짐 ${blackOff})`);
  else ok('발표자 창의 B로 청중 화면을 가렸다 풂');

  await presenter.keyboard.press('ArrowLeft');
  await page.waitForSelector('[data-stage="closed"]', { timeout: 2000 }).catch(() => problem('돌아오기', "발표자 창의 '이전'으로 무대가 닫히지 않았어요"));
  await sleep(700);
  const back = await current(page);
  if (back !== 'quiz#1') problem('돌아온장', `무대를 닫은 뒤 장이 ${back} (quiz#1이어야 함)`);
  await presenter.keyboard.press('ArrowRight');
  await page.waitForSelector('[data-stage="open"]', { timeout: 2000 });
  await sleep(500);
  if ((await count()) !== '3') problem('유지', `무대를 다시 띄웠더니 무대가 새로 불려 왔어요 (받은 횟수 ${await count()})`);
  else ok('마지막 장으로 돌아왔다가 다시 띄워도 무대가 그대로 남아 있음');

  // 무대를 눌러 초점이 무대 안에 있어도 '이전'은 덱이 받는다
  await page.locator('iframe[title="OX 퀴즈 무대"]').click({ position: { x: 40, y: 40 } });
  await page.keyboard.press('ArrowLeft');
  const closed = await page.waitForSelector('[data-stage="closed"]', { timeout: 2000 }).then(() => true, () => false);
  if (!closed) problem('초점', "무대에 초점이 있을 때 '이전'이 덱에 닿지 않았어요");
  else ok("무대에 초점이 있어도 '이전'으로 마지막 장에 돌아옴");
  await ctx.close();
}

/** 다른 출처 무대: 덮개 → 무대 주소로 이동, 뒤로 가기로 돌아오면 덮개가 걷혀야 한다 */
async function navigatedStage() {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'ko-KR' });
  let handoff = null;
  await ctx.route(`${QUIZ_HOST}/**`, (route) => {
    handoff = route.request().url();
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>quiz</p>' });
  });
  const page = await ctx.newPage();
  watch(page, '청중(다른 출처 무대)');
  await page.goto(`${BASE}#/1/1`);
  await page.waitForSelector('[data-slide="cover"]');
  await page.evaluate(() => {
    window.__restored = false;
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) window.__restored = true;
    });
  });
  await page.keyboard.press('End');
  await sleep(1500);
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('text=OX 퀴즈로 넘어가는 중', { timeout: 3000 }).catch(() => problem('덮개', '무대로 넘어가는 덮개가 안 떠요'));
  await page.waitForURL(`${QUIZ_HOST}/ox/stage`, { timeout: 5000 }).catch(() => undefined);
  if (!handoff || !handoff.endsWith('/ox/stage')) problem('이동', `무대 주소로 안 갔어요 (${handoff})`);
  else ok(`다른 출처면 무대 주소로 이동 (${handoff})`);

  await page.goBack({ waitUntil: 'commit' });
  await page.waitForSelector('[data-slide="quiz"]', { timeout: 5000 });
  await sleep(1200);
  const restored = await page.evaluate(() => window.__restored === true).catch(() => false);
  const covered = await page
    .getByText('OX 퀴즈로 넘어가는 중')
    .isVisible()
    .catch(() => false);
  if (covered) problem('캐시덮개', '뒤로 가기로 돌아왔는데 덮개가 화면을 가려요');
  else ok(`뒤로 가기로 돌아오면 덮개가 걷힘 (${restored ? '뒤로 가기 캐시에서 되살아남' : '새로 불러옴'})`);
  if (!restored) notes.set('캐시', '이번에는 뒤로 가기 캐시가 아니라 새로 불러왔어요. 캐시로 되살아나는 경우는 재지 못했어요');
  await ctx.close();
}

async function main() {
  await waitServer();
  // 실제 Chrome처럼 뒤로 가기 캐시(bfcache)를 켠다(Playwright는 기본으로 끈다)
  browser = await chromium.launch({ channel: 'chrome', headless: true, ignoreDefaultArgs: ['--disable-back-forward-cache'] });

  let first = null;
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: 'ko-KR' });
    await ctx.route(`${QUIZ_HOST}/**`, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>quiz</p>' }));
    const { page, seen } = await walk(ctx, vp);
    if (first && first.join() !== seen.join()) problem(`순서|${vp.name}`, `${vp.name}: 동작 순서가 1920×1080과 달라요`);
    first ??= seen;

    if (vp === VIEWPORTS[0]) {
      // 거꾸로 한 칸: 같은 장의 앞 동작
      await page.keyboard.press('ArrowLeft');
      await sleep(900);
      const back = await current(page);
      if (back !== 'quiz#0') problem('뒤로', `뒤로 가기: quiz 동작 2에서 한 칸 뒤가 ${back}`);
      else ok('뒤로 가기: quiz 동작 2 → 동작 1');

      // 발표자 창: 다른 위치(#/3/1)를 들고 열려도 먼저 열린 청중 화면의 위치를 따르고, 그 뒤로는 같이 넘어간다
      const want = await page.evaluate(() => location.hash);
      const presenter = await ctx.newPage();
      watch(presenter, '발표자');
      await presenter.goto(`${BASE}?presenter#/3/1`);
      await presenter.waitForSelector('text=메모');
      await sleep(600);
      const got = await presenter.evaluate(() => location.hash);
      if (got !== want) problem('인사', `다른 위치로 연 발표자 창이 청중 화면 위치(${want})를 따르지 않았어요 (${got})`);
      else ok(`다른 위치(#/3/1)로 연 발표자 창도 청중 화면 위치(${want})를 따름`);
      await presenter.keyboard.press('ArrowLeft');
      await sleep(1200);
      const moved = await current(page);
      const aHash = await page.evaluate(() => location.hash);
      const pHash = await presenter.evaluate(() => location.hash);
      if (aHash !== pHash || !moved.startsWith('advice')) problem('발표자', `발표자 창에서 '이전'을 눌렀는데 청중 화면이 ${moved} (${aHash} / ${pHash})`);
      else ok(`발표자 창에서 넘기면 청중 화면도 같이 넘어감 (${moved})`);
      await presenter.close();
    }
    await ctx.close();
  }

  await embeddedStage();
  await navigatedStage();

  console.log(`\n문제 ${problems.size}건 · 브라우저 오류 ${errors.length}건 · 참고 ${notes.size}건`);
  for (const p of problems.values()) console.log(`  ✗ ${p}`);
  for (const e of new Set(errors)) console.log(`  ! ${e}`);
  for (const n of notes.values()) console.log(`  · ${n}`);
}

let code = 0;
try {
  await main();
  if (problems.size || errors.length) code = 1;
} catch (err) {
  console.error(`\n  ✗ ${err.stack ?? err.message}`);
  code = 1;
} finally {
  await browser?.close().catch(() => undefined);
  preview.kill();
  process.exit(code);
}

// 장마다 얼마나 꽉 찼는지 잰다(화면 캡처 없이 DOM으로). 각 장의 마지막 동작을 본다.
// 사용: npm run build && node e2e/density.mjs [--strict] [--text]  (--text: 빽빽한 장의 보이는 글을 함께 찍는다)
//  - 글자 수: 보이는 글자 수(공백 뺌)
//  - 덮인 면적: 글자·그림이 덮은 면적 ÷ 본문 자리 면적
//  - 여백: 내용 묶음과 판 가장자리 사이 가장 좁은 거리(rem)
// 기준(BREATH)을 넘는 장은 '빽빽'으로 표시하고, --strict면 실패로 끝낸다.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4181;
const BASE = `http://127.0.0.1:${PORT}/`;
/** 여유 기준: 한 장의 글자 수, 내용과 가장자리 사이 최소 여백(rem) */
export const BREATH = { chars: 140, margin: 5 };
const strict = process.argv.includes('--strict');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const preview = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });

function measure() {
  const canvas = document.querySelector('.deck-canvas');
  const cr = canvas.getBoundingClientRect();
  const rem = cr.width / 120;
  const slides = document.querySelectorAll('[data-slide]');
  const slide = slides[slides.length - 1];
  const hidden = (el) => {
    let o = 1;
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') return true;
      o *= Number(cs.opacity);
    }
    return o < 0.15;
  };
  const boxes = [];
  let chars = 0;
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const s = t.textContent.replace(/\s/g, '');
    if (!s || hidden(t.parentElement) || t.parentElement.closest('[data-fine-print]')) continue;
    chars += s.length;
    const range = document.createRange();
    range.selectNodeContents(t);
    for (const r of range.getClientRects()) if (r.width > 2 && r.height > 2) boxes.push(r);
  }
  for (const el of slide.querySelectorAll('img, video, svg')) {
    if (hidden(el) || el.closest('svg') !== el && el.tagName === 'svg') continue;
    const r = el.getBoundingClientRect();
    if (r.width > 20 && r.height > 20) boxes.push(r);
  }
  const text = [...slide.querySelectorAll('p, h1, h2, h3, li, span')].filter((el) => !hidden(el) && el.children.length === 0 && el.textContent.trim()).map((el) => el.textContent.trim()).join(' | ');
  if (!boxes.length) return { id: slide.dataset.slide, chars, cover: 0, margin: 60, text };
  const u = { l: Math.min(...boxes.map((b) => b.left)), t: Math.min(...boxes.map((b) => b.top)), r: Math.max(...boxes.map((b) => b.right)), b: Math.max(...boxes.map((b) => b.bottom)) };
  const area = boxes.reduce((a, b) => a + b.width * b.height, 0);
  const margin = Math.min(u.l - cr.left, u.t - cr.top, cr.right - u.r, cr.bottom - u.b) / rem;
  return { id: slide.dataset.slide, chars, cover: area / (cr.width * cr.height), margin, text };
}

let browser;
try {
  for (let i = 0; i < 150; i++) {
    try { if ((await fetch(BASE)).ok) break; } catch {}
    await sleep(100);
  }
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  // 장 목록: 전체 보기 없이 End로 마지막 장 번호를 얻는다
  await page.keyboard.press('End');
  await sleep(600);
  const [lastIndex] = (await page.evaluate(() => location.hash)).replace('#/', '').split('/').map(Number);
  const rows = [];
  // 주소의 장 번호는 1부터 센다: lastIndex = 장 수
  for (let i = 0; i < lastIndex; i++) {
    // 다음 장 첫 동작으로 간 뒤 '이전' = 이 장의 마지막 동작
    if (i < lastIndex - 1) {
      await page.goto(`${BASE}#/${i + 2}/1`);
      await page.reload({ waitUntil: 'networkidle' });
      await sleep(400);
      await page.keyboard.press('ArrowLeft');
    } else {
      await page.keyboard.press('End');
    }
    await sleep(2600);
    rows.push(await page.evaluate(measure));
  }
  let tight = 0;
  console.log('장                         글자  덮인면적  여백(rem)');
  for (const r of rows) {
    const bad = r.chars > BREATH.chars || r.margin < BREATH.margin;
    if (bad) tight++;
    console.log(`${bad ? '빽빽' : '    '} ${r.id.padEnd(24)} ${String(r.chars).padStart(4)}   ${(r.cover * 100).toFixed(0).padStart(3)}%    ${r.margin.toFixed(1)}`);
    if (bad && process.argv.includes('--text')) console.log(`      ${r.text}`);
  }
  console.log(`\n기준: 글자 ${BREATH.chars}자 이하, 여백 ${BREATH.margin}rem 이상 · 넘은 장 ${tight}/${rows.length}`);
  if (strict && tight) process.exitCode = 1;
} finally {
  await browser?.close();
  preview.kill();
}

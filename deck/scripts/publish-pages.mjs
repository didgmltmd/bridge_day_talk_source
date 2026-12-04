// 공개본을 빌드해 GitHub Pages 저장소에 올린다.
//
//   npm run publish:pages            빌드 → 검사 → 올리기
//   npm run publish:pages -- --dry   빌드 → 검사까지만
//
// 공개본에는 발표자 메모, 석유한잔 구간, OX 퀴즈(장·QR·테일넷 주소)가 들어가지 않는다.
// 검사에서 하나라도 걸리면 올리지 않는다.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'didgmltmd/bridge_day_talk';
const SITE = 'https://didgmltmd.github.io/bridge_day_talk/';
const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist-pages');
const dry = process.argv.includes('--dry');

// 윈도우에서 npx 는 .cmd 라 셸이 필요하다. git·gh 는 셸 없이 불러야 한글 글이 쪼개지지 않는다.
const shell = (cmd) => process.platform === 'win32' && cmd === 'npx';
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: shell(cmd) });
const read = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', shell: shell(cmd) }).trim();

// 1) 빌드
run('npx', ['vite', 'build', '--mode', 'pages']);

// 2) 검사: 메모 글과 테일넷 주소가 빌드 결과에 남았나
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|css|html|json|txt|map)$/.test(name)) files.push(p);
  }
};
walk(out);
const text = files.map((f) => readFileSync(f, 'utf8')).join('\n');

const slidesDir = join(root, 'src', 'slides');
const notes = [];
for (const name of readdirSync(slidesDir)) {
  const src = readFileSync(join(slidesDir, name), 'utf8');
  for (const m of src.matchAll(/notes:\s*'((?:[^'\\\n]|\\.)*)'/g)) notes.push(m[1]);
}
// 메모마다 앞부분(이스케이프 전까지 최대 12자)을 찾아본다
const leaks = notes
  .map((n) => n.split('\\')[0].slice(0, 12))
  .filter((frag) => frag.length >= 6 && text.includes(frag));
const banned = [/tail[0-9a-f]+\.ts\.net/i, /\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+\b/];
const hits = banned.filter((re) => re.test(text)).map(String);
// 석유한잔(이래가꼬) 구간: 회사·현장 글과 그림이 빠졌나
for (const word of ['금호', '이래가꼬', '울산', '지게차', 'assets/petro']) if (text.includes(word)) hits.push(`석유한잔: ${word}`);
if (existsSync(join(out, 'assets', 'petro'))) hits.push('석유한잔: assets/petro 폴더');
// 발표용에만 쓰는 사진(비공개 출처·얼굴)
if (existsSync(join(out, 'assets', 'me-local')) || text.includes('me-local/')) hits.push('발표용 사진: me-local');

if (notes.length === 0) throw new Error('발표자 메모를 하나도 찾지 못했어요. 검사 규칙을 확인해 주세요.');
if (leaks.length || hits.length) {
  console.error('공개본에 남으면 안 되는 글이 있어요. 올리지 않습니다.');
  for (const l of leaks) console.error('  메모:', l);
  for (const h of hits) console.error('  주소:', h);
  process.exit(1);
}
console.log(`검사 통과: 메모 ${notes.length}개·테일넷 주소·석유한잔 글과 그림 없음 (${files.length}개 파일)`);

writeFileSync(join(out, '.nojekyll'), '');
writeFileSync(
  join(out, 'README.md'),
  `# 개발자가 아니라 해결사다\n\nBRIDGE DAY 2026 '선배 포트폴리오' 발표 슬라이드(공개본)입니다.\n\n- 보기: ${SITE}\n- 넘기기: → ← 또는 화면을 좌우로 밀기 · F 전체 화면 · O 전체 보기\n\n이 저장소는 빌드 결과만 담고 있습니다.\n`,
);
if (dry) {
  console.log(`--dry: ${relative(root, out)} 까지만 만들었어요.`);
  process.exit(0);
}

// 3) 올리기: 저장소를 받아 내용을 통째로 바꾼 뒤 일반 푸시(강제 푸시 없음)
const work = mkdtempSync(join(tmpdir(), 'deck-pages-'));
try {
  run('gh', ['repo', 'clone', REPO, work]);
  for (const name of readdirSync(work)) if (name !== '.git') rmSync(join(work, name), { recursive: true, force: true });
  cpSync(out, work, { recursive: true });
  run('git', ['-c', 'core.autocrlf=false', 'add', '-A'], work);
  if (!read('git', ['status', '--porcelain'], work)) {
    console.log('바뀐 것이 없어요.');
  } else {
    run('git', ['commit', '-q', '-m', 'chore: 발표 슬라이드 공개본 갱신'], work);
    run('git', ['push', '-q', 'origin', 'HEAD:main'], work);
    console.log(`올렸어요: ${SITE} (Pages 반영까지 1~2분)`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

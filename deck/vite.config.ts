import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * 공개본(`--mode pages`)에서 장마다 붙은 발표자 메모(`notes: '…'`)를 빈 글로 바꾼다.
 * 메모 글이 빌드 결과에 아예 들어가지 않게 하려는 것이다(화면에서 숨기는 것만으로는 JS 안에 남는다).
 * 메모가 작은따옴표 글 하나가 아니면(이어 붙이기·템플릿 글 등) 놓치지 않도록 빌드를 멈춘다.
 */
function stripNotes(): Plugin {
  const NOTE = /notes:\s*'(?:[^'\\\n]|\\.)*'(?=\s*[,}])/g;
  return {
    name: 'strip-speaker-notes',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]src[\\/]slides[\\/].+\.tsx?$/.test(id)) return null;
      const total = code.match(/\bnotes\s*:/g)?.length ?? 0;
      if (total === 0) return null;
      let replaced = 0;
      const out = code.replace(NOTE, () => {
        replaced += 1;
        return "notes: ''";
      });
      if (replaced !== total) {
        this.error(`발표자 메모 ${total}개 중 ${replaced}개만 지웠어요. 메모를 작은따옴표 글 하나로 써 주세요: ${id}`);
      }
      return { code: out, map: null };
    },
  };
}

/** 공개본에서 빼는 그림 폴더(public/assets 아래). 석유한잔 구간, 발표용에만 쓰는 사진(me-local) */
const PUBLIC_HIDDEN_ASSETS = ['petro', 'me-local'];

/** 공개본 빌드 결과에서 쓰지 않는 그림 폴더를 지운다(public/ 은 통째로 복사되므로) */
function dropHiddenAssets(): Plugin {
  return {
    name: 'drop-hidden-assets',
    apply: 'build',
    writeBundle(options) {
      for (const dir of PUBLIC_HIDDEN_ASSETS) rmSync(`${options.dir}/assets/${dir}`, { recursive: true, force: true });
    },
  };
}

export default defineConfig(({ mode }) => ({
  // 어느 경로 아래에 올려도 돌도록 상대 경로로 만든다
  base: './',
  plugins: [mode === 'pages' && stripNotes(), react(), tailwindcss(), mode === 'pages' && dropHiddenAssets()],
  resolve: {
    // 공개본: 석유한잔 구간을 빈 목록으로 바꿔 글·수치가 JS에 들어가지 않게 한다
    alias: mode === 'pages' ? [{ find: /^\.\/petro$/, replacement: fileURLToPath(new URL('./src/slides/petro.public.ts', import.meta.url)) }] : [],
  },
  build: {
    outDir: mode === 'pages' ? 'dist-pages' : 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
  server: { port: 5180 },
  preview: { port: 4173 },
}));

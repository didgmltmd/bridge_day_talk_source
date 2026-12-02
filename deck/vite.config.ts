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

export default defineConfig(({ mode }) => ({
  // 어느 경로 아래에 올려도 돌도록 상대 경로로 만든다
  base: './',
  plugins: [mode === 'pages' && stripNotes(), react(), tailwindcss()],
  build: {
    outDir: mode === 'pages' ? 'dist-pages' : 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
  server: { port: 5180 },
  preview: { port: 4173 },
}));

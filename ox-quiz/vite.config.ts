import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const serverPort = process.env.PORT ?? '8799';

export default defineConfig({
  // 어떤 경로 아래에 올려도(예: Funnel /ox) 같은 결과물이 돌도록 상대 경로로 만든다.
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    sourcemap: false,
    rolldownOptions: {
      input: {
        index: `${root}index.html`,
        stage: `${root}stage.html`,
        host: `${root}host.html`,
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/socket.io': { target: `http://127.0.0.1:${serverPort}`, ws: true },
      '/api': `http://127.0.0.1:${serverPort}`,
    },
  },
});

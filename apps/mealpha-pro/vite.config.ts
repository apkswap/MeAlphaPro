import path from 'path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const projectDir = fileURLToPath(new URL('.', import.meta.url));
const appPackage = JSON.parse(readFileSync(path.resolve(projectDir, 'package.json'), 'utf8')) as { version: string };
const appVersion = appPackage.version;
const appReleaseLabel = 'v' + appVersion.split('.')[0];
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_RELEASE_LABEL__: JSON.stringify(appReleaseLabel),
  },
  base: './',
  plugins: [react()],
  build: { target: 'esnext', sourcemap: false, reportCompressedSize: false },
  server: { host: '127.0.0.1', port: 8080, strictPort: true },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(projectDir, './src'),
      '@project/components': path.resolve(projectDir, '../../packages/components'),
    },
  },
});

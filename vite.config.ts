import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const isSingleFile = mode === 'singlefile';

  return {
    base: './',
    plugins: [react(), ...(isSingleFile ? [viteSingleFile()] : [])],
    build: isSingleFile
      ? {
          outDir: 'dist-embed',
          assetsInlineLimit: 100000000,
          cssCodeSplit: false,
        }
      : {
          outDir: 'dist',
        },
  };
});

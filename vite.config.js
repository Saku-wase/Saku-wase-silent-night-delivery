import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'esnext',
    assetsInlineLimit: 0,
    rollupOptions: { output: { entryFileNames: 'game.js', chunkFileNames: 'game-[name].js', assetFileNames: '[name][extname]' } }
  }
});

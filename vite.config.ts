import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    chunkSizeWarningLimit: 40000,
    rollupOptions: { output: { inlineDynamicImports: true } }
  },
  server: { port: 38176, strictPort: true },
})

import { defineConfig } from 'vite'
export default defineConfig({
  root:'frontend',
  plugins: [{
    name:'desktop-csp', apply:'build',
    transformIndexHtml() {
      return [{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',
        content:"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"},injectTo:'head-prepend'}]
    }
  }],
  build: { outDir:'../cmd/desktop/ui', emptyOutDir:true, rollupOptions: {
    output: { manualChunks: { markdown: ['markdown-to-jsx'] } },
    onwarn(warning, warn) {
      if (warning.code==='MODULE_LEVEL_DIRECTIVE' && warning.message.includes('use client')) return
      warn(warning)
    }
  } },
  resolve: { dedupe: ['react','react-dom'] },
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 5198, strictPort: true, fs: { allow: ['.', '../ggary'] } },
  optimizeDeps: { exclude: ['@ggary/core','@ggary/react','@ggary/icons','@ggary/structure','@ggary/theme-ggarry'] }
})

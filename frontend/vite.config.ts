import path from 'node:path'

import vue from '@vitejs/plugin-vue'
import autoprefixer from 'autoprefixer'
import frappeuiPlugin from 'frappe-ui/vite'
import tailwindcss from 'tailwindcss'
import { defineConfig } from 'vite'

export default defineConfig({
  css: {
    postcss: {
      plugins: [tailwindcss({ config: './tailwind.status.config.js' }), autoprefixer()],
    },
  },
  plugins: [
    frappeuiPlugin({
      lucideIcons: { componentGlobs: [] },
      frappeProxy: false,
      jinjaBootData: false,
      buildConfig: false,
    }),
    vue(),
  ],
  build: {
    outDir: '../beacon/public/frontend',
    emptyOutDir: true,
  },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: {
    port: 8090,
    proxy: { '/api': 'http://beacon.localhost:8000' },
  },
  optimizeDeps: {
    exclude: ['frappe-ui'],
  },
})

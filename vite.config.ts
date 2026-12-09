import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  base: '/standup-roller/',
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // ui-kit's package entry is one 2.8 MB bundle (Highcharts included); its icon SFCs ship in lib/
      '@uikit-icons': fileURLToPath(
        new URL('./node_modules/@pocketprep/ui-kit/lib/components/Icons', import.meta.url),
      ),
    },
  },
})

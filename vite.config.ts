import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { visualizer } from 'rollup-plugin-visualizer'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version?: string }

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version ?? '0.0.0')
  },
  plugins: [
    react(),
    ...(process.env.ANALYZE
      ? [
          visualizer({
            filename: 'stats.json',
            template: 'raw-data',
            gzipSize: true,
            brotliSize: true
          })
        ]
      : []),
    VitePWA({
      // Never reload silently — the in-app UpdatePrompt asks first so a
      // running focus session is not interrupted.
      registerType: 'prompt',
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      includeAssets: [
        'favicon.svg',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/maskable-512.png',
        'apple-touch-icon-180.png',
        'icons/favicon-32.png',
        'icons/favicon-16x16.png',
        'og-image.png'
      ],
      manifest: {
        name: 'Tarteeb',
        short_name: 'Tarteeb',
        description:
          'Tarteeb-e-Sukoon — private, local-first daily planner with brain dump, Aaj ke 3, deadlines, habits, focus timer and namaz tracker.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait-primary',
        shortcuts: [
          { name: 'Add Task', short_name: 'Add Task', url: '/#/later' },
          { name: 'Start Focus', short_name: 'Focus', url: '/#/focus' }
        ],
        background_color: '#FFFFFF',
        theme_color: '#FFFFFF',
        categories: ['productivity', 'lifestyle'],
        share_target: {
          action: '/share',
          method: 'POST',
          params: { title: 'title', text: 'text', url: 'url' },
          files: [
            {
              name: 'files',
              accept: ['image/*', 'application/pdf', 'text/plain']
            }
          ]
        },
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [
          { name: 'Quick add', short_name: 'Quick add', url: '/?quick=1', description: 'Turant task add karo' },
          { name: 'Brain dump', short_name: 'Brain dump', url: '/#/', description: 'Turant kuch likh do' },
          { name: 'Focus', short_name: 'Focus', url: '/#/focus', description: 'Pomodoro shuru karo' },
          { name: 'Namaz', short_name: 'Namaz', url: '/#/namaz', description: 'Aaj ki namaz dekho' }
        ]
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,woff2,svg,png,webmanifest}']
      }
    })
  ],
  build: {
    manifest: Boolean(process.env.ANALYZE),
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          dexie: ['dexie', 'dexie-react-hooks'],
          adhan: ['adhan'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          motion: ['framer-motion']
        }
      }
    }
  }
})

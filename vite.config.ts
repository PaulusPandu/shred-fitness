import { defineConfig } from 'vite'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
const base = process.env.GITHUB_ACTIONS === 'true' ? '/shred-fitness/' : '/'
export default defineConfig({
  base,
  plugins: [tailwind(), VitePWA({
    registerType: 'autoUpdate',
    manifest: { name: 'Setline Training', short_name: 'Setline', start_url: base, scope:base, display: 'standalone', theme_color: '#0b0d11', background_color: '#0b0d11', icons: [{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}] },
    workbox: {
      skipWaiting: true,
      clientsClaim: true,
      globPatterns: ['**/*.{js,css,html,png,svg}', 'data/exercises.json'],
      globIgnores: ['data/images/**'],
      maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
      runtimeCaching: [{urlPattern: ({url}) => url.origin === self.location.origin && /\/data\/images\/[^/]+\.(?:webp|svg)$/i.test(url.pathname), handler:'CacheFirst', options:{cacheName:'exercise-poses',cacheableResponse:{statuses:[200]},expiration:{maxEntries:1500,maxAgeSeconds:31536000}}}]
    }
  })]
})

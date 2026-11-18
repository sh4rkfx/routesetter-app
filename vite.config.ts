/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// NFR-01: Der Build-Output ist vollständig statisch und stellt keine
// Laufzeit-Requests nach außen (keine CDNs, Fonts, Analytics).
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
  },
  plugins: [
    VitePWA({
      // 'prompt': neuer Service Worker wartet, bis der Nutzer im
      // Update-Banner "Neu laden" wählt (FR-PWA-03, pwa/registerSW.ts).
      registerType: 'prompt',
      manifest: false, // manifest.webmanifest liegt fertig in public/
      includeAssets: [
        'icon-192.png',
        'icon-512.png',
        'icon-maskable-512.png',
        'apple-touch-icon.png',
        'manifest.webmanifest',
      ],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webmanifest}'],
        // Fotos liegen als dataURL in IndexedDB — kein Runtime-Caching nötig.
        runtimeCaching: [],
      },
    }),
  ],
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
  },
});

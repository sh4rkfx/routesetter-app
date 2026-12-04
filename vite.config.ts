/// <reference types="vitest/config" />
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

/** Kurz-Hash des gebauten Stands; leer, wenn weder CI-Variable noch git verfügbar. */
function buildCommit(): string {
  const fromCI = process.env.WORKERS_CI_COMMIT_SHA ?? process.env.GITHUB_SHA;
  if (fromCI) return fromCI.slice(0, 7);
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

// NFR-01: Der Build-Output ist vollständig statisch und stellt keine
// Laufzeit-Requests nach außen (keine CDNs, Fonts, Analytics).
export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(buildCommit()),
  },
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
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.d.ts', 'src/main.ts'],
      reporter: ['text-summary', 'html'],
      // Untergrenze knapp unter dem Ist-Stand: Abdeckung darf nicht unbemerkt sinken.
      thresholds: { statements: 78, branches: 68, functions: 77, lines: 80 },
    },
  },
});

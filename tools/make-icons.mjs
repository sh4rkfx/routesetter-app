// Icon-Generator (M3): baut das App-Icon aus demselben Blob-Algorithmus
// wie die Rendering-Engine (organische Griffe + Beta-Kette) und rastert
// PNGs nach public/. Aufruf: npm run icons
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

/* blob()/rng() 1:1 aus src/render/engine.ts (JS-Kopie für Node) */
function rng(s) {
  s >>>= 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function blob(cx, cy, r, seed, sxr = 1, syr = 1, pts = 11, jit = 0.2) {
  const rnd = rng(seed);
  const P = [];
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2,
      rr = r * (1 - jit + rnd() * jit * 2);
    P.push([cx + Math.cos(a) * rr * sxr, cy + Math.sin(a) * rr * syr]);
  }
  let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
  for (let i = 0; i < pts; i++) {
    const p0 = P[(i - 1 + pts) % pts],
      p1 = P[i],
      p2 = P[(i + 1) % pts],
      p3 = P[(i + 2) % pts];
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

/* Palette wie COLORS[0] (Orange) + Beta-LH-Blau */
const HI = '#ffb07a',
  C = '#ff6a2b',
  LO = '#b8410f',
  LH = '#6fa8ff',
  BG = '#14171b';

function hold(cx, cy, r, seed, grad) {
  return `
  <ellipse cx="${cx + 3}" cy="${cy + r * 0.55}" rx="${r}" ry="${r * 0.5}" fill="#000" fill-opacity=".3"/>
  <path d="${blob(cx, cy, r, seed)}" fill="url(#${grad})" stroke="rgba(0,0,0,.35)" stroke-width="3"/>
  <path d="M${cx - r * 0.6},${cy - r * 0.28} Q${cx},${cy - r * 0.62} ${cx + r * 0.6},${cy - r * 0.28}"
    fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>`;
}

/**
 * maskable=true: randloser Hintergrund und Motiv auf 80 % verkleinert —
 * Android schneidet maskierbare Icons auf Kreis/Squircle zu; die
 * abgerundete Variante mit Rand ist nur für purpose "any" gedacht.
 */
function buildSvg({ maskable = false } = {}) {
  const grad = (id) => `
    <radialGradient id="${id}" cx="38%" cy="32%" r="75%">
      <stop offset="0" stop-color="${HI}"/><stop offset=".55" stop-color="${C}"/><stop offset="1" stop-color="${LO}"/>
    </radialGradient>`;
  // Kette bottom-left → top-right, alles innerhalb der Maskable-Safe-Zone
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>${grad('g1')}${grad('g2')}${grad('g3')}</defs>
  <rect width="512" height="512" rx="${maskable ? 0 : 115}" fill="${BG}"/>
  <g transform="${maskable ? 'translate(51.2 51.2) scale(.8)' : ''}">
  <g fill="#fff" fill-opacity=".07">
    <circle cx="130" cy="150" r="7"/><circle cx="382" cy="330" r="7"/>
    <circle cx="150" cy="260" r="7"/><circle cx="360" cy="220" r="7"/>
  </g>
  <path d="M150 420 L246 268 L342 128" fill="none" stroke="${LH}" stroke-width="13"
    stroke-linecap="round" stroke-dasharray="2 19" stroke-opacity=".95"/>
  ${hold(172, 382, 44, 7, 'g1')}
  ${hold(246, 268, 56, 21, 'g2')}
  ${hold(322, 158, 68, 42, 'g3')}
  </g>
</svg>`;
}

const svg = buildSvg();
writeFileSync(new URL('./icon.svg', import.meta.url), svg);
const buf = Buffer.from(svg);
const out = (f) => new URL(`../public/${f}`, import.meta.url).pathname;
await sharp(buf).resize(512, 512).png().toFile(out('icon-512.png'));
await sharp(buf).resize(192, 192).png().toFile(out('icon-192.png'));
await sharp(Buffer.from(buildSvg({ maskable: true })))
  .resize(512, 512)
  .png()
  .toFile(out('icon-maskable-512.png'));
await sharp(buf)
  .resize(180, 180)
  .flatten({ background: BG })
  .png()
  .toFile(out('apple-touch-icon.png'));

// Store-Assets (M6b) für @capacitor/assets: resources/icon.png (1024,
// ohne Alpha — App-Store-Pflicht) + Splash 2732² (Icon zentriert).
import { mkdirSync } from 'node:fs';
const res = (f) => new URL(`../resources/${f}`, import.meta.url).pathname;
mkdirSync(new URL('../resources/', import.meta.url), { recursive: true });
await sharp(buf).resize(1024, 1024).flatten({ background: BG }).png().toFile(res('icon.png'));
const centered = await sharp(buf).resize(1024, 1024).png().toBuffer();
const splash = sharp({
  create: { width: 2732, height: 2732, channels: 4, background: BG },
}).composite([{ input: centered, gravity: 'center' }]);
await splash.png().toFile(res('splash.png'));
await splash.png().toFile(res('splash-dark.png'));
console.log('Icons: public/icon-512/192, apple-touch-icon · Store: resources/icon, splash(+dark)');

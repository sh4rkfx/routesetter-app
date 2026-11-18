// Organische Griff-Geometrie (SPEC §11): deterministischer PRNG + Catmull-Rom-
// Blob. Rein funktional — keine DOM-Abhängigkeit, Grundlage der Snapshot-Tests.

/** Mulberry32-artiger PRNG — deterministisch pro Seed (Blob-Jitter). */
export function rng(s: number): () => number {
  s >>>= 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stabiler Hash der Hold-id → Blob-Seed (gleiche id ⇒ gleicher Pfad). */
export function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Organischer "Blob": geschlossener Catmull-Rom-Pfad mit seed-basiertem
 * Radius-Jitter (SPEC §11).
 */
export function blob(
  cx: number,
  cy: number,
  r: number,
  seed: number,
  sxr = 1,
  syr = 1,
  pts = 11,
  jit = 0.2,
): string {
  const rnd = rng(seed);
  const P: [number, number][] = [];
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2,
      rr = r * (1 - jit + rnd() * jit * 2);
    P.push([cx + Math.cos(a) * rr * sxr, cy + Math.sin(a) * rr * syr]);
  }
  const first = P[0]!;
  let d = `M${first[0].toFixed(1)},${first[1].toFixed(1)}`;
  for (let i = 0; i < pts; i++) {
    const p0 = P[(i - 1 + pts) % pts]!,
      p1 = P[i]!,
      p2 = P[(i + 1) % pts]!,
      p3 = P[(i + 2) % pts]!;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6,
      c1y = p1[1] + (p2[1] - p0[1]) / 6,
      c2x = p2[0] - (p3[0] - p1[0]) / 6,
      c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

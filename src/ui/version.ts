// Versionsanzeige: Auf dem Handy muss erkennbar sein, welcher Stand läuft
// (der Service Worker liefert nach einem Deploy erst nach "Neu laden" aus).
// Die Werte setzt Vite beim Build ein (vite.config.ts → define).

export function versionLabel(version = __APP_VERSION__, commit = __APP_COMMIT__): string {
  return commit ? `Version ${version} · ${commit}` : `Version ${version}`;
}

export function showVersion(): void {
  const el = document.getElementById('appVersion');
  if (el) el.textContent = versionLabel();
}

// Service-Worker-Registrierung (FR-PWA-01) + Update-Hinweis (FR-PWA-03).
// registerType 'prompt' (vite.config.ts): wartet ein neuer SW, zeigen wir
// einen Banner; "Neu laden" aktiviert ihn und lädt die Seite neu.
import { registerSW } from 'virtual:pwa-register';
import { isNativeShell } from '../util/native';

export function setupPWA(): void {
  // Capacitor-Shell (M6b): Assets liegen lokal im App-Bundle, Updates
  // kommen über den Store — kein Service Worker, kein Update-Banner.
  if (isNativeShell()) return;
  const updateSW = registerSW({
    onNeedRefresh() {
      showUpdateBar(() => void updateSW(true));
    },
    onRegisterError() {
      // Registrierung kann in Sandboxes scheitern — App läuft trotzdem
      // (Prototyp: .catch(()=>{}) am register-Aufruf).
    },
  });
}

/** Banner oben mittig; abweisbar (Update kommt dann beim nächsten Start). */
export function showUpdateBar(reload: () => void): void {
  if (document.getElementById('updateBar')) return;
  const bar = document.createElement('div');
  bar.id = 'updateBar';
  const msg = document.createElement('span');
  msg.textContent = 'Neue Version verfügbar.';
  const btn = document.createElement('button');
  btn.className = 'mini';
  btn.id = 'updateReload';
  btn.textContent = 'Neu laden';
  btn.onclick = reload;
  const dismiss = document.createElement('button');
  dismiss.className = 'mini';
  dismiss.title = 'Später (beim nächsten Start)';
  dismiss.textContent = '✕';
  dismiss.onclick = () => bar.remove();
  bar.append(msg, btn, dismiss);
  document.body.appendChild(bar);
}

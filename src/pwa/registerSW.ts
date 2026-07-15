// Service-Worker-Registrierung (FR-PWA-01) via vite-plugin-pwa.
// registerType 'prompt' ist in vite.config.ts vorbereitet; der sichtbare
// Update-Hinweis (FR-PWA-03) kommt erst in M3 — bis dahin verhält sich
// die App bei Updates wie der Prototyp (neue Version beim nächsten Start).
import { registerSW } from 'virtual:pwa-register';

export function setupPWA(): void {
  registerSW({
    onRegisterError() {
      // Registrierung kann in Sandboxes scheitern — App läuft trotzdem
      // (Prototyp: .catch(()=>{}) am register-Aufruf).
    },
  });
}

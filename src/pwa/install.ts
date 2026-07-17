// Install-Flow (M3): Chromium feuert beforeinstallprompt — wir fangen es
// ab und bieten den Prompt über einen Button in der Bibliothek an.
// iOS kennt das Event nicht; dort gilt die Anleitung in der README
// ("Zum Startbildschirm hinzufügen").
import { toast } from '../ui/toast';
import { isNativeShell } from '../util/native';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function setupInstall(): void {
  // In der nativen Shell (M6b) ist die App bereits installiert
  if (isNativeShell()) return;
  const btn = document.getElementById('btnInstall') as HTMLButtonElement | null;
  if (!btn) return;
  let deferred: BeforeInstallPromptEvent | null = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    btn.classList.remove('hidden');
  });

  btn.onclick = async () => {
    if (!deferred) return;
    const ev = deferred;
    deferred = null;
    btn.classList.add('hidden');
    await ev.prompt();
    const choice = await ev.userChoice;
    if (choice.outcome !== 'accepted') btn.classList.remove('hidden');
  };

  window.addEventListener('appinstalled', () => {
    deferred = null;
    btn.classList.add('hidden');
    toast('Setline installiert ✓');
  });
}

import { beforeEach, describe, expect, it, vi } from 'vitest';

// virtual:pwa-register existiert nur im Vite-Build — für den Test mocken
// (vi.hoisted, weil vi.mock an den Dateianfang gehoistet wird)
const { registerSW } = vi.hoisted(() => ({ registerSW: vi.fn() }));
vi.mock('virtual:pwa-register', () => ({ registerSW }));

import { setupPWA, showUpdateBar } from '../src/pwa/registerSW';
import { setupInstall } from '../src/pwa/install';

beforeEach(() => {
  document.body.innerHTML = '';
  registerSW.mockReset();
});

describe('SW-Update-Hinweis (FR-PWA-03)', () => {
  it('onNeedRefresh zeigt den Banner; "Neu laden" aktiviert den neuen SW', () => {
    const updateSW = vi.fn();
    registerSW.mockReturnValue(updateSW);
    setupPWA();
    expect(registerSW).toHaveBeenCalledOnce();
    expect(document.getElementById('updateBar')).toBeNull();

    const { onNeedRefresh } = registerSW.mock.calls[0]![0] as { onNeedRefresh: () => void };
    onNeedRefresh();
    const bar = document.getElementById('updateBar');
    expect(bar?.textContent).toContain('Neue Version verfügbar');

    (document.getElementById('updateReload') as HTMLButtonElement).click();
    expect(updateSW).toHaveBeenCalledWith(true);
  });

  it('✕ verwirft den Banner; doppelter Aufruf erzeugt keinen zweiten', () => {
    showUpdateBar(() => {});
    showUpdateBar(() => {});
    expect(document.querySelectorAll('#updateBar')).toHaveLength(1);
    (document.querySelector('#updateBar button[title^="Später"]') as HTMLButtonElement).click();
    expect(document.getElementById('updateBar')).toBeNull();
  });

  it('Install-Flow: Button erscheint bei beforeinstallprompt, Prompt beim Klick', async () => {
    document.body.innerHTML =
      '<button class="mini hidden" id="btnInstall">App installieren</button><div id="toast"></div>';
    setupInstall();
    const btn = document.getElementById('btnInstall') as HTMLButtonElement;
    expect(btn.classList.contains('hidden')).toBe(true);

    const prompt = vi.fn().mockResolvedValue(undefined);
    const ev = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    ev.prompt = prompt;
    ev.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(ev);
    expect(btn.classList.contains('hidden')).toBe(false);

    btn.click();
    await Promise.resolve();
    expect(prompt).toHaveBeenCalledOnce();
    expect(btn.classList.contains('hidden')).toBe(true);

    window.dispatchEvent(new Event('appinstalled'));
    expect(document.getElementById('toast')?.textContent).toContain('installiert');
  });

  it('Capacitor-Shell: kein SW, kein Install-Button (M6b)', () => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    registerSW.mockReturnValue(vi.fn());
    setupPWA();
    expect(registerSW).not.toHaveBeenCalled();

    document.body.innerHTML =
      '<button class="mini hidden" id="btnInstall">App installieren</button>';
    setupInstall();
    window.dispatchEvent(new Event('beforeinstallprompt'));
    expect(document.getElementById('btnInstall')!.classList.contains('hidden')).toBe(true);
    vi.unstubAllGlobals();
  });

  it('onRegisterError crasht nicht (Sandbox, NFR-06)', () => {
    registerSW.mockReturnValue(vi.fn());
    setupPWA();
    const { onRegisterError } = registerSW.mock.calls[0]![0] as {
      onRegisterError: (e: unknown) => void;
    };
    expect(() => onRegisterError(new Error('blocked'))).not.toThrow();
  });
});

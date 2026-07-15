import { describe, expect, it } from 'vitest';

// Smoke-Test für das Setup (Schritt 1): Vitest + happy-dom laufen.
describe('setup', () => {
  it('stellt eine DOM-Umgebung bereit', () => {
    const div = document.createElement('div');
    div.textContent = 'ok';
    expect(div.textContent).toBe('ok');
  });
});

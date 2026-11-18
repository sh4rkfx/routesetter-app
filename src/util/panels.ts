// Zentrales Öffnen/Schließen von Drawer, Bottom-Sheets und Leisten.
// Geschlossene Panels sind per CSS nur aus dem Bild geschoben — ohne
// `inert` blieben ihre Buttons per Tab erreichbar und für Screenreader
// sichtbar (NFR-04). `inert` nimmt sie aus Fokus- und A11y-Baum.

export function setPanel(el: HTMLElement, open: boolean): void {
  el.dataset.open = open ? '1' : '0';
  el.inert = !open;
}

export function isOpen(el: HTMLElement | null): boolean {
  return el?.dataset.open === '1';
}

/** Bibliothek ein/aus; beim Schließen Fokus zurück an den Auslöser. */
export function setDrawerOpen(open: boolean, returnFocus?: HTMLElement): void {
  const drawer = document.getElementById('drawer');
  const scrim = document.getElementById('scrim');
  if (!drawer || !scrim) return;
  const wasOpen = isOpen(drawer);
  setPanel(drawer, open);
  scrim.dataset.open = open ? '1' : '0';
  if (open && !wasOpen)
    drawer.querySelector<HTMLElement>('#btnNew')?.focus({ preventScroll: true });
  if (!open && wasOpen) returnFocus?.focus({ preventScroll: true });
}

/**
 * Umschalter-Zustand: data-Attribut (fürs CSS, wie bisher) + aria-pressed
 * (für Screenreader — bisher erfuhren sie nicht, ob z. B. "Beta" an ist).
 */
export function setPressed(el: HTMLElement, on: boolean, key: 'on' | 'active' = 'on'): void {
  el.dataset[key] = on ? '1' : '0';
  el.setAttribute('aria-pressed', on ? 'true' : 'false');
}

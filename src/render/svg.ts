// Gemeinsame SVG-Helfer für Engine und Zusatzebenen (kein Import-Zyklus).
export const NS = 'http://www.w3.org/2000/svg';

export function el(tag: string, attrs: Record<string, string | number> = {}): SVGElement {
  const n = document.createElementNS(NS, tag) as SVGElement;
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  return n;
}

/** Dunkle Kontur für Texte auf Fotos (konkrete Farbe, Export-sicher). */
export const INK_DARK = '#0e1114';

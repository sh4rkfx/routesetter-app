// Kurzlebige Statusmeldung unten mittig (Prototyp-Verhalten: 2,6 s).
let timer: number | undefined;

export function toast(msg: string): void {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.dataset.show = '1';
  clearTimeout(timer);
  timer = window.setTimeout(() => (t.dataset.show = '0'), 2600);
}

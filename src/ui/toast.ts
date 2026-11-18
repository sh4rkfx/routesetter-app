// Kurzlebige Statusmeldung unten mittig (Prototyp-Verhalten: 2,6 s).
// Optional mit Aktion ("Rückgängig") — dann 6 s sichtbar und klickbar.
export interface ToastAction {
  label: string;
  run: () => void;
}

let timer: number | undefined;

function hide(t: HTMLElement): void {
  t.dataset.show = '0';
  delete t.dataset.action;
}

export function toast(msg: string, action?: ToastAction): void {
  const t = document.getElementById('toast');
  if (!t) return;
  const text = document.createElement('span');
  text.textContent = msg;
  t.replaceChildren(text);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-action';
    b.textContent = action.label;
    b.onclick = () => {
      clearTimeout(timer);
      hide(t);
      action.run();
    };
    t.append(b);
    t.dataset.action = '1';
  } else {
    delete t.dataset.action;
  }
  t.dataset.show = '1';
  clearTimeout(timer);
  timer = window.setTimeout(() => hide(t), action ? 6000 : 2600);
}

// Dateinamen aus Routennamen: ohne Zeichen, die auf Windows/Android/iOS-
// Dateisystemen scheitern (z. B. "Riss/Kante: 6b" ⇒ "Riss_Kante_6b").
export function safeFileStem(name: string, grade: string): string {
  const base = (name || 'route')
    // eslint-disable-next-line no-control-regex -- Steuerzeichen sind in Dateinamen verboten
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 80);
  const g = grade.replace(/[^\w+-]/g, '');
  return (base || 'route') + (g ? '_' + g : '');
}

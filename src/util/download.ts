// Export-Ausgabe (M5): auf Touch-Geräten via Web Share API (Share-Sheet
// auf Android/iOS — direkt ans Setter-Team), sonst klassischer Download.
// Auch die Grundlage für den späteren Capacitor-Zweig (M6).

export type ExportOutcome = 'shared' | 'downloaded' | 'cancelled';

/** Anchor-Download wie im Prototyp (URL nach 2 s freigeben). */
export function download(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function canShareFile(file: File): boolean {
  return (
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] }) &&
    // Nur auf Touch-Geräten: am Desktop bleibt der vertraute Download
    window.matchMedia('(pointer: coarse)').matches
  );
}

/**
 * Teilt die Datei übers System-Share-Sheet oder lädt sie herunter.
 * 'cancelled' = Nutzer hat das Share-Sheet abgebrochen (kein Fallback-
 * Download, kein Erfolgs-Toast).
 */
export async function shareOrDownload(
  blob: Blob,
  filename: string,
  title?: string,
): Promise<ExportOutcome> {
  const file = new File([blob], filename, { type: blob.type });
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title: title ?? filename });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
      // Share fehlgeschlagen (z. B. Policy) → Download-Fallback
    }
  }
  download(blob, filename);
  return 'downloaded';
}

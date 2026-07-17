// Export-Ausgabe (M5/M6b): in der Capacitor-Shell über die nativen
// Filesystem/Share-Plugins (Blob-Downloads funktionieren in WKWebView
// nicht), auf Touch-Browsern via Web Share API, sonst Download.
import { isNativeShell, nativePlugins } from './native';

export type ExportOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed';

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
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onload = () => res(String(rd.result).replace(/^data:[^,]*,/, ''));
    rd.onerror = () => rej(new Error('Blob konnte nicht gelesen werden'));
    rd.readAsDataURL(blob);
  });
}

/** Nativ (Capacitor): Datei in den Cache schreiben und via Share-Sheet teilen. */
async function shareNative(blob: Blob, filename: string, title?: string): Promise<ExportOutcome> {
  try {
    const { Filesystem, Share } = nativePlugins();
    const data = await blobToBase64(blob);
    const written = await Filesystem.writeFile({ path: filename, data, directory: 'CACHE' });
    await Share.share({ title: title ?? filename, files: [written.uri] });
    return 'shared';
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (err instanceof Error && (err.name === 'AbortError' || /cancel/i.test(msg)))
      return 'cancelled';
    return 'failed';
  }
}

export async function shareOrDownload(
  blob: Blob,
  filename: string,
  title?: string,
): Promise<ExportOutcome> {
  if (isNativeShell()) return shareNative(blob, filename, title);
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

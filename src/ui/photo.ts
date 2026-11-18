// Foto-Pipeline (FR-WALL-01/02): Datei → dekodieren → auf ≤1400 px
// längste Kante skalieren → JPEG ~0.82 als Data-URL.
//
// Gegenüber M0 robuster und flüssiger:
// - createImageBitmap dekodiert abseits des Hauptthreads (FR-WALL-02:
//   kein UI-Freeze > 500 ms bei 12-MP-Fotos), inkl. EXIF-Ausrichtung;
//   Fallback über Object-URL statt FileReader-Base64 (spart das Kodieren
//   des 5-MB-Originals).
// - Nicht dekodierbare Formate (z. B. HEIC außerhalb von Safari) liefern
//   eine verständliche Fehlermeldung statt still nichts zu tun.
export const MAX_EDGE = 1400;
export const JPEG_QUALITY = 0.82;

export interface CompressedPhoto {
  dataUrl: string;
  /** Höhe/Breite */
  aspect: number;
}

export class PhotoError extends Error {
  override name = 'PhotoError';
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release(): void;
}

async function decode(file: Blob): Promise<Decoded> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close() };
    } catch {
      // manche Browser lehnen Optionen/Formate ab ⇒ klassischer Weg
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('decode'));
      i.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch {
    URL.revokeObjectURL(url);
    throw new PhotoError(
      'Dieses Bildformat kann hier nicht gelesen werden (z. B. HEIC). Bitte JPEG oder PNG wählen.',
    );
  }
}

export async function compressPhoto(file: Blob): Promise<CompressedPhoto> {
  if (file.type && !file.type.startsWith('image/'))
    throw new PhotoError('Die gewählte Datei ist kein Bild.');
  const d = await decode(file);
  try {
    if (!d.width || !d.height) throw new PhotoError('Das Bild ist leer oder beschädigt.');
    const sc = Math.min(1, MAX_EDGE / Math.max(d.width, d.height));
    const cw = Math.max(1, Math.round(d.width * sc));
    const ch = Math.max(1, Math.round(d.height * sc));
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = ch;
    const ctx = cv.getContext('2d');
    if (!ctx) throw new PhotoError('Bildverarbeitung auf diesem Gerät nicht verfügbar.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(d.source, 0, 0, cw, ch);
    const dataUrl = cv.toDataURL('image/jpeg', JPEG_QUALITY);
    // Bei Speichermangel liefern Browser still "data:," statt eines Fehlers
    if (!dataUrl.startsWith('data:image/jpeg;base64,'))
      throw new PhotoError('Foto zu groß für den Gerätespeicher — bitte kleineres Bild wählen.');
    return { dataUrl, aspect: ch / cw };
  } finally {
    d.release();
  }
}

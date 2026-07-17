// Erkennung der Capacitor-Shell (M6b) — über die vom Nativ-Container
// injizierte Runtime, damit der Web-Build keine Capacitor-Imports braucht.
// Im Browser/als PWA ist window.Capacitor nicht gesetzt.

interface FilesystemPlugin {
  writeFile(o: { path: string; data: string; directory: string }): Promise<{ uri: string }>;
}

interface SharePlugin {
  share(o: { title?: string; files: string[] }): Promise<unknown>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: { Filesystem?: FilesystemPlugin; Share?: SharePlugin };
}

function capacitor(): CapacitorGlobal | undefined {
  return (globalThis as { Capacitor?: CapacitorGlobal }).Capacitor;
}

/** true nur innerhalb der nativen App-Hülle (iOS/Android via Capacitor). */
export function isNativeShell(): boolean {
  return capacitor()?.isNativePlatform?.() === true;
}

/** Plugin-Zugriff; wirft, wenn die Shell die Plugins nicht bereitstellt. */
export function nativePlugins(): { Filesystem: FilesystemPlugin; Share: SharePlugin } {
  const p = capacitor()?.Plugins;
  if (!p?.Filesystem || !p.Share) throw new Error('Capacitor-Plugins nicht verfügbar');
  return { Filesystem: p.Filesystem, Share: p.Share };
}

// Persistent Storage (M5): bittet den Browser, IndexedDB nicht bei
// Platzmangel zu räumen — wichtig v. a. für Safari/iOS. Wird nach dem
// ersten erfolgreichen Speichern angefordert (beste Grant-Chancen bei
// installierter PWA); Fehlschlag ist ok, JSON-Backup bleibt das Netz.
let requested = false;

export async function ensurePersistentStorage(): Promise<boolean | null> {
  if (requested) return null;
  requested = true;
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

/** Nur für Tests: erneutes Anfordern erlauben. */
export function resetPersistRequestForTests(): void {
  requested = false;
}

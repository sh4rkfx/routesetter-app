// Beta-Modus (FR-BETA-04): Griffe in Reihenfolge antippen statt einzeln
// im Panel. Tippen weist die nächste Beta-Nummer zu (Hand alternierend),
// erneutes Tippen nimmt den Griff aus der Beta und nummeriert neu.
import type { Hold } from '../model/hold';
import type { Route } from '../model/route';
import { renumberBeta } from '../model/route';

/** Hand für den nächsten Zug: Gegenhand des bisher letzten Beta-Griffs. */
function nextHand(route: Route, except: Hold): 'L' | 'R' {
  let last: Hold | null = null;
  for (const h of route.holds) {
    if (h === except || h.beta == null) continue;
    if (!last || (h.beta as number) > (last.beta as number)) last = h;
  }
  return last?.hand === 'L' ? 'R' : 'L';
}

/**
 * Tipp im Beta-Modus. Liefert den neuen Beta-Zähler; Tritte sind
 * bewusst ausgenommen (Beta beschreibt Handzüge, SPEC §9).
 */
export function toggleBeta(route: Route, hold: Hold, counter: number): number {
  if (hold.kind !== 'hand') return counter;
  if (hold.beta != null) {
    hold.beta = null;
    hold.hand = '';
    return renumberBeta(route);
  }
  hold.hand = nextHand(route, hold);
  hold.beta = counter + 1;
  return counter + 1;
}

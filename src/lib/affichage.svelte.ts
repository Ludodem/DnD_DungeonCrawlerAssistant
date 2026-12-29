/* Les préférences d'affichage de cet appareil, gardées d'une partie à l'autre. */
const CLEF = 'donjon-sans-mj:affichage';

function lire(): { legende: boolean } {
  try {
    const o = JSON.parse(localStorage.getItem(CLEF) ?? '{}') as { legende?: unknown };
    return { legende: o.legende !== false };
  } catch {
    return { legende: true };
  }
}
export const affichage = $state(lire());

export function basculerLegende(): void {
  affichage.legende = !affichage.legende;
  try {
    localStorage.setItem(CLEF, JSON.stringify(affichage));
  } catch {
    /* stockage refusé : la préférence vaut pour cette visite */
  }
}

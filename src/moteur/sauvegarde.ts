import type { Partie } from './types';

/* La partie en cours vit dans le navigateur de l'appareil qui tient l'outil. */

const CLEF = 'donjon-sans-mj:partie';

export function lire(): Partie | null {
  try {
    const s = localStorage.getItem(CLEF);
    if (!s) return null;
    const o = JSON.parse(s) as Partie;
    return o && o.v === 1 && Array.isArray(o.salles) ? o : null;
  } catch {
    return null;
  }
}
export function ecrire(p: Partie): void {
  try {
    localStorage.setItem(CLEF, JSON.stringify(p));
  } catch {
    /* stockage plein ou refusé : la partie continue sans sauvegarde */
  }
}
export function effacer(): void {
  try {
    localStorage.removeItem(CLEF);
  } catch {
    /* rien à faire */
  }
}

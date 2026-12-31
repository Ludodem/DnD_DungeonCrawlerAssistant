import type { Decor, Salle } from './types';

/*
 * Le décor d'une salle occupe une ou plusieurs cases. Un meuble (un « abri ») peut être encombrant, et la table
 * peut le déplacer s'il n'est pas scellé ou trop lourd.
 */

export const largeurDe = (d: Decor): number => d.l ?? 1;
export const hauteurDe = (d: Decor): number => d.h ?? 1;
export const couvre = (d: Decor, x: number, y: number): boolean => x >= d.x && x < d.x + largeurDe(d) && y >= d.y && y < d.y + hauteurDe(d);
export function casesDe(d: Decor): [number, number][] {
  const cases: [number, number][] = [];
  for (let x = d.x; x < d.x + largeurDe(d); x++) for (let y = d.y; y < d.y + hauteurDe(d); y++) cases.push([x, y]);
  return cases;
}

/* L'encombrement d'un meuble se lit dans son nom : un ensemble (« lit et fauteuils ») prend 2 × 2 cases, une pièce longue 2 × 1. */
const ENSEMBLE = /\blits?\b| et /i;
const LONG = /sarcophage|tombeau|tables?\b|wagonnet|établi|rayonnage/i;
export function gabaritDe(nom: string): [number, number] {
  if (ENSEMBLE.test(nom)) return [2, 2];
  if (LONG.test(nom)) return [2, 1];
  return [1, 1];
}

/* Ce qui est en pierre, scellé ou bâti pour tenir ne se déplace pas. */
const FIXE = /pierre|sarcophage|tombeau|stalle|barricade|racine|souche/i;
export const estMobile = (s: Salle, d: Decor): boolean => d.t === 'abri' && !FIXE.test(s.noms.abri ?? '');

/** `l`, `h` : pour essayer un autre encombrement que le sien. Vrai si ce meuble peut être posé avec son coin en (x, y) : dans la salle, sur des cases libres, sans chevaucher un escalier ni un bord de zone. */
export function peutAller(s: Salle, d: Decor, x: number, y: number, l = largeurDe(d), h = hauteurDe(d)): boolean {
  const cible: Decor = { ...d, x, y, l, h };
  const zoneDe = (cx: number, cy: number) => s.zones.findIndex((z) => cx >= z.x && cx < z.x + z.l && cy >= z.y && cy < z.y + z.h);
  const cases = casesDe(cible);
  const zone = zoneDe(cases[0][0], cases[0][1]);
  return cases.every(
    ([cx, cy]) =>
      cx >= 0 &&
      cy >= 0 &&
      cx < s.l &&
      cy < s.h &&
      zoneDe(cx, cy) === zone &&
      !s.decors.some((autre) => autre !== d && couvre(autre, cx, cy)) &&
      !s.zones.some((z) => z.escaliers.some(([ex, ey]) => ex === cx && ey === cy)),
  );
}

/*
 * Sort ou capacité ? Un sort officiel se contre et peut dépendre d'une concentration ; une capacité
 * de monstre, non. Les scripts marquent le nom d'un sort avec sort(), et l'outil l'affiche comme tel.
 */
const MARQUE = '§';
export const sort = (nom: string): string => MARQUE + nom;
export function lireNom(nom: string): { nom: string; sort: boolean } {
  return nom.startsWith(MARQUE) ? { nom: nom.slice(MARQUE.length), sort: true } : { nom, sort: false };
}

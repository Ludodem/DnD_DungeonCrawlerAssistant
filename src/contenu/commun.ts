/* ATTENTION, DIVULGÂCHAGE. Ce qui est commun à tous les donjons : compositions de rencontre, trésors. */
import type { Genre, Objet, Rarete } from '../moteur/types';

/** Compositions de rencontre : châssis et part du budget. */
export const GABARITS: Record<string, [string, number][]> = {
  nuee: [['essaim', 0.6], ['lourd', 0.4]],
  equipe: [['lourd', 0.7], ['essaim', 0.3]],
  meute: [['meute', 1]],
  embuscade: [['tireur', 0.5], ['meute', 0.5]],
  galerie: [['brute', 0.6], ['essaim', 0.4]],
  lueurs: [['leurre', 0.5], ['lourd', 0.5]],
  gardes: [['brute', 0.5], ['tireur', 0.5]],
};
export const GABARITS_FACILES = ['nuee', 'equipe', 'meute'];
export const GABARITS_DURS = ['embuscade', 'galerie', 'lueurs', 'gardes', 'meute', 'equipe'];

/*
 * Les consommables que l'outil nomme lui-même, par rareté. Valeurs du SRD 5.2.1 (Potions of Healing,
 * Spell Scroll). Les potions figurent deux fois : elles sortent plus souvent que les parchemins.
 */
const potion = (n: string, soin: string): Objet => ({ n, t: `Action bonus pour la boire ou la faire boire à une créature à 1 case : rend ${soin} PV.` });
const parchemin = (niveau: number, dd: number, attaque: number): Objet => ({
  n: `Parchemin de sort de niveau ${niveau} (Spell Scroll)`,
  t: `Un sort de niveau ${niveau}, au choix de la table ou tiré au hasard. Utilisable par qui a ce sort sur sa liste. DD de sauvegarde ${dd}, +${attaque} pour toucher.`,
});
export const CONSOMMABLES: Partial<Record<Rarete, Objet[]>> = {
  commun: [potion('Potion de soins (Potion of Healing)', '2d4 + 2'), potion('Potion de soins (Potion of Healing)', '2d4 + 2'), parchemin(1, 13, 5)],
  'peu commun': [potion('Potion de soins supérieurs (Potion of Healing, greater)', '4d4 + 4'), potion('Potion de soins supérieurs (Potion of Healing, greater)', '4d4 + 4'), parchemin(2, 13, 5), parchemin(3, 15, 7)],
  rare: [potion('Potion de soins excellents (Potion of Healing, superior)', '8d4 + 8'), parchemin(4, 15, 7)],
};
/** Les familles de tables d'objets magiques aléatoires du Dungeon Master's Guide 2024. */
export const FAMILLES = ['Arcana', 'Armaments', 'Implements', 'Relics'];
/** Ce que le plan du rescapé indique pour une salle pas encore visitée. */
/** Ce qui peut trahir un passage dérobé dans la salle qui le cache : une fois sur deux, la description en glisse un. */
export const INDICES_PASSAGE = [
  "Un courant d'air vient d'un mur où il n'y a pas de porte.",
  'Des traces de pas vont droit vers un mur, et s’y arrêtent.',
  'Un pan de mur sonne plus clair que les autres quand on passe devant.',
  'La poussière du sol dessine un quart de cercle au pied d’un mur.',
];
export const INDICE: Record<Genre, string> = { combat: 'monstres', boss: 'le cœur', piege: 'danger', rencontre: "quelqu'un", entree: 'entrée', calme: 'calme', vide: 'rien' };

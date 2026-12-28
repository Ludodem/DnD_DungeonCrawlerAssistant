/* ATTENTION, DIVULGÂCHAGE. Ce qui est commun à tous les donjons : compositions de rencontre, trésors. */
import type { Genre, Objet } from '../moteur/types';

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

export const OBJETS: Objet[] = [
  { n: 'Potion de soins', t: 'Action bonus pour la boire : rend 2d4 + 2 PV.' },
  { n: "Fiole d'acide", t: "Action : à lancer jusqu'à 4 cases. Toute créature à 1 case du point d'impact fait une sauvegarde de Dextérité DD 13 : 3d6 dégâts d'acide, moitié si réussie." },
  { n: 'Potion de soins', t: 'Action bonus pour la boire : rend 2d4 + 2 PV.' },
  { n: 'Sel de veille', t: "Action bonus : à respirer. Met fin aux états Charmé et Effrayé sur soi, et donne l'avantage à la prochaine sauvegarde de Sagesse dans l'heure." },
  { n: 'Lanterne révélatrice', t: "Une seule utilisation, 1 heure. Lumière vive sur 6 cases : les ennemis qui s'y trouvent ne peuvent pas se cacher et les jets de Perception du groupe ont l'avantage." },
  { n: 'Potion de soins supérieure', t: 'Action bonus pour la boire : rend 4d4 + 4 PV.' },
];
export const EFFET_OBJET_BOSS = "Serti sur une arme pendant un repos court, il en fait une arme +1 (jets d'attaque et de dégâts).";

/** Ce que le plan du rescapé indique pour une salle pas encore visitée. */
export const INDICE: Record<Genre, string> = { combat: 'monstres', boss: 'le cœur', piege: 'danger', rencontre: "quelqu'un", entree: 'entrée' };

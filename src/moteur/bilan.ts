import { DEFS } from '../contenu';
import type { Monstre, Partie } from './types';
import { lots } from './tresor';
import { valeur } from './xp';

/*
 * Le bilan de sortie. Deux totaux d'XP : tous les ennemis rencontrés, et ceux qui comptent comme vaincus.
 * Par défaut, « vaincu » suit ce que l'outil a vu (mis hors de combat) ; la table peut corriger chaque
 * ennemi à la main, parce qu'on oublie parfois d'appuyer sur un bouton en plein combat.
 */

export type EtatBilan = 'vaincu' | 'parti' | 'debout';
export interface MonstreBilan {
  id: string;
  label: string;
  nom: string;
  cr: string;
  xp: number;
  /** Ce que l'outil a constaté pendant le combat. */
  etat: EtatBilan;
  /** Ce que la table retient pour l'XP. */
  compte: boolean;
}
export interface CombatBilan {
  salle: number;
  nom: string;
  monstres: MonstreBilan[];
  xpRencontres: number;
  xpVaincus: number;
}
export interface Bilan {
  combats: CombatBilan[];
  xpRencontres: number;
  xpVaincus: number;
  nbRencontres: number;
  nbVaincus: number;
  sallesExplorees: number;
  salles: number;
  /** Trésors du donjon que le groupe n'a pas ramassés. */
  tresorsLaisses: number;
}

/** Un ennemi compte comme vaincu si la table l'a dit ; sinon, s'il a été mis hors de combat. */
export const compteVaincu = (m: Monstre): boolean => m.compte ?? !!m.mort;

export function bilan(p: Partie): Bilan {
  const combats: CombatBilan[] = [];
  for (const s of [...p.salles].sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0))) {
    if (!s.combat || !s.combat.monstres.length) continue;
    const monstres = s.combat.monstres.map((m): MonstreBilan => {
      const v = valeur(p, m);
      return { id: m.id, label: m.label, nom: DEFS[m.type].nom, cr: v.cr, xp: v.xp, etat: m.mort ? 'vaincu' : m.parti ? 'parti' : 'debout', compte: compteVaincu(m) };
    });
    combats.push({
      salle: s.id,
      nom: s.nom,
      monstres,
      xpRencontres: monstres.reduce((a, m) => a + m.xp, 0),
      xpVaincus: monstres.reduce((a, m) => a + (m.compte ? m.xp : 0), 0),
    });
  }
  const tous = combats.flatMap((c) => c.monstres);
  return {
    combats,
    xpRencontres: combats.reduce((a, c) => a + c.xpRencontres, 0),
    xpVaincus: combats.reduce((a, c) => a + c.xpVaincus, 0),
    nbRencontres: tous.length,
    nbVaincus: tous.filter((m) => m.compte).length,
    sallesExplorees: p.salles.filter((s) => s.exploree).length,
    salles: p.salles.length,
    tresorsLaisses: lots(p).filter((l) => !l.pris).length,
  };
}

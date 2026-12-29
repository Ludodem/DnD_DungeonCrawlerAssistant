import { nouvellePartie } from '../moteur/partie';
import { ecrire, effacer, lire } from '../moteur/sauvegarde';
import type { Partie, Reglages } from '../moteur/types';

/* La partie affichée. Toute action passe par agir() : elle devient annulable et elle est sauvegardée. */

export const jeu = $state<{ p: Partie | null; annulables: number }>({ p: lire(), annulables: 0 });
let historique: string[] = [];

export function agir(f: (p: Partie) => void): void {
  if (!jeu.p) return;
  historique.push(JSON.stringify(jeu.p));
  if (historique.length > 20) historique.shift();
  jeu.p.annonce = '';
  f(jeu.p);
  jeu.annulables = historique.length;
  ecrire(jeu.p);
}

export function annuler(): void {
  const avant = historique.pop();
  if (!avant) return;
  jeu.p = JSON.parse(avant) as Partie;
  jeu.annulables = historique.length;
  ecrire(jeu.p);
}

/** Un réglage qui ne mérite pas un « Annuler » (désigner un personnage) : enregistré, mais hors de l'historique. */
export function noter(f: (p: Partie) => void): void {
  if (!jeu.p) return;
  f(jeu.p);
  ecrire(jeu.p);
}

const CLEF_GROUPE = 'donjon-sans-mj:groupe';
export interface Nom {
  nom: string;
  joueur: string;
}
/** Le groupe de la dernière partie, pour ne pas le ressaisir. */
export function lireGroupe(): Nom[] {
  try {
    const o = JSON.parse(localStorage.getItem(CLEF_GROUPE) ?? '[]') as unknown;
    return Array.isArray(o) ? o.map((x) => ({ nom: String(x?.nom ?? ''), joueur: String(x?.joueur ?? '') })) : [];
  } catch {
    return [];
  }
}

export function commencer(r: Reglages, noms: Nom[] = []): void {
  try {
    localStorage.setItem(CLEF_GROUPE, JSON.stringify(noms));
  } catch {
    /* stockage refusé : on ne retient pas le groupe */
  }
  jeu.p = nouvellePartie(r, noms);
  historique = [];
  jeu.annulables = 0;
  ecrire(jeu.p);
}

export function quitter(): void {
  jeu.p = null;
  historique = [];
  jeu.annulables = 0;
  effacer();
}

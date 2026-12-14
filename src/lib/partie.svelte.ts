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

export function commencer(r: Reglages): void {
  jeu.p = nouvellePartie(r);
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

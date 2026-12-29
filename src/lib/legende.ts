import { DEFS, themeDe } from '../contenu';
import { regleDanger } from '../moteur/echelle';
import type { Partie, Salle } from '../moteur/types';
import { couleurPion } from './couleurs';
import { degatsDe, metres } from './format';

/* Ce que la table doit savoir pour redessiner la salle et la jouer : chaque élément présent, son nom ici, sa règle. */

export interface Element {
  /** Sert à choisir la pastille de couleur. */
  cle: 'entree' | 'porte' | 'obstacle' | 'difficile' | 'abri' | 'danger' | 'haut' | 'bas' | 'escalier' | 'ennemis';
  nom: string;
  regle: string;
  /** Pour les ennemis : la couleur de leurs pions. */
  couleur?: string;
}

const maj = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

export function elements(p: Partie, s: Salle): Element[] {
  const out: Element[] = [
    { cle: 'entree', nom: 'Votre entrée', regle: '' },
    { cle: 'porte', nom: 'Porte', regle: '' },
  ];
  const presents = new Set(s.decors.map((d) => d.t));
  if (presents.has('obstacle')) out.push({ cle: 'obstacle', nom: maj(s.noms.obstacle), regle: 'infranchissable, bloque la vue' });
  if (presents.has('abri')) out.push({ cle: 'abri', nom: maj(s.noms.abri), regle: 'abri partiel (+2 à la CA), se franchit comme un terrain difficile' });
  if (presents.has('difficile')) out.push({ cle: 'difficile', nom: maj(s.noms.difficile), regle: 'terrain difficile' });
  if (presents.has('danger')) {
    const d = regleDanger(p.reglages.niveau);
    const t = themeDe(p).danger;
    out.push({ cle: 'danger', nom: maj(s.noms.danger), regle: `y entrer ou y finir son tour inflige ${d.des}d6 ${degatsDe(t.type)}, moitié sur une sauvegarde de ${t.carac} DD ${d.dd} réussie` });
  }
  for (const z of s.zones) {
    const ou = z.t === 'haut' ? 'surélevé' : 'en contrebas';
    const regle =
      z.hauteur > 1.5
        ? "on passe par l'escalier, ou on grimpe (chaque case coûte double) ; une chute inflige 1d6 dégâts contondants et met À terre"
        : 'franchir le bord coûte 1 case de déplacement en plus';
    out.push({ cle: z.t, nom: `${maj(z.nom)}, ${ou} de ${metres(z.hauteur / 1.5)} m`, regle });
  }
  if (s.zones.some((z) => z.escaliers.length)) out.push({ cle: 'escalier', nom: 'Escalier', regle: '' });
  if (s.combat && !s.combat.fini && s.combat.round === 1) {
    // Une ligne par type d'ennemi, à la couleur de ses pions.
    const f = s.combat;
    const places = new Set(f.monstres.filter((m) => m.pos && !m.mort && !m.parti).map((m) => m.type));
    for (const t of Object.keys(f.lettres).filter((x) => places.has(x)))
      out.push({ cle: 'ennemis', nom: `Pions ${f.lettres[t]} : ${DEFS[t].pluriel}, positions de départ`, regle: '', couleur: couleurPion(f.lettres[t]) });
  }
  return out;
}

/** Vrai si la salle a de quoi gêner un monstre qui marche. */
export const reliefGenant = (s: Salle): boolean => s.zones.some((z) => z.hauteur > 1.5) || s.decors.some((d) => d.t === 'danger');

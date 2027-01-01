import { DEFS } from '../contenu';
import { vivant } from './combat';
import type { Combat, Partie, Salle } from './types';

/*
 * L'ordre de jeu d'un combat : les personnages (initiative saisie par la table) et les ennemis (initiative
 * tirée par l'outil), du plus rapide au plus lent. À égalité, les ennemis passent avant (règle de la table).
 * Un personnage qui a fait 20 naturel à l'initiative joue avant tout le monde.
 */

export interface Combattant {
  /** Unique dans le round : un adversaire qui joue deux fois a deux entrées. */
  cle: string;
  genre: 'pj' | 'monstre';
  id: string;
  nom: string;
  /** Ce qui est écrit dans le médaillon : A1, ou les initiales du personnage. */
  label: string;
  /** `null` : un personnage dont la table n'a pas saisi l'initiative. Il passe en dernier. */
  init: number | null;
  /** 20 naturel à l'initiative. */
  crit?: boolean;
  joue: boolean;
  /** Un ennemi dont le tour est joué mais pas encore validé par la table : il a toujours la main. */
  enCours?: boolean;
  /** Sa réaction du round est encore disponible. */
  reaction: boolean;
}

const initiales = (nom: string): string => {
  const mots = nom.trim().split(/\s+/).filter(Boolean);
  return ((mots.length > 1 ? mots[0][0] + mots[1][0] : nom.trim().slice(0, 2)) || '?').toUpperCase();
};

/** Vrai dès que la table a saisi au moins une initiative : c'est ce qui allume le bandeau. */
export const ordreConnu = (f: Combat | undefined): boolean => !!f && !f.fini && Object.keys(f.initsPj ?? {}).length + Object.keys(f.critsPj ?? {}).length > 0;

export function ordre(p: Partie, s: Salle): Combattant[] {
  const f = s.combat;
  if (!f) return [];
  const liste: (Combattant & { rang: number })[] = [];
  (p.persos ?? []).forEach((x, i) => {
    const init = f.initsPj?.[x.id] ?? null;
    liste.push({ cle: x.id, genre: 'pj', id: x.id, nom: x.nom, label: initiales(x.nom), init, ...(f.critsPj?.[x.id] ? { crit: true } : {}), joue: !!f.jouesPj?.[x.id], reaction: !f.reacPj?.[x.id], rang: i });
  });
  f.monstres.filter(vivant).forEach((m, i) => {
    const def = DEFS[m.type];
    const tours = def.tpr ?? 1;
    for (let t = 0; t < tours; t++) {
      // Le second tour d'un adversaire seul arrive dix points d'initiative plus bas.
      const init = t === 0 ? f.inits[m.type] : Math.max(1, f.inits[m.type] - 10);
      // Le tour qu'il vient de jouer ne compte comme joué qu'une fois validé par la table.
      const enCours = !!m.enCours && t === m.joue - 1;
      liste.push({ cle: `${m.id}:${t}`, genre: 'monstre', id: m.id, nom: def.nom, label: m.label, init, joue: m.joue > t && !enCours, ...(enCours ? { enCours } : {}), reaction: !m.reaction, rang: 100 + i });
    }
  });
  const valeur = (c: Combattant) => (c.crit ? Infinity : c.init === null ? -Infinity : c.init);
  const devant = (a: Combattant, b: Combattant) => (valeur(a) === valeur(b) ? 0 : valeur(a) > valeur(b) ? -1 : 1);
  return liste
    .sort((a, b) => devant(a, b) || (a.crit && b.crit ? (b.init ?? 0) - (a.init ?? 0) : 0) || (a.genre === b.genre ? a.rang - b.rang : a.genre === 'monstre' ? -1 : 1))
    .map(({ rang: _, ...c }) => c);
}

/**
 * Celui dont c'est le tour. L'ordre n'est qu'une proposition : la table peut donner la main à qui elle veut
 * (`courant`), par exemple quand plusieurs personnages qui se suivent échangent leurs tours. Sans choix de sa
 * part, c'est le premier de l'ordre qui n'a pas encore joué. `null` quand tout le monde a joué.
 */
export function actif(p: Partie, s: Salle): Combattant | null {
  const liste = ordre(p, s);
  const voulu = s.combat?.courant;
  return liste.find((c) => c.cle === voulu && !c.joue) ?? liste.find((c) => !c.joue) ?? null;
}

/**
 * À appeler après tout ce qui peut faire passer la main. Quand un personnage devient actif, sa réaction lui
 * revient et il est désigné : ce qu'il inflige sera noté pour lui.
 */
export function passerLaMain(p: Partie, s: Salle): void {
  const f = s.combat;
  if (!f || !ordreConnu(f)) return;
  // Celui à qui la table avait donné la main a joué (ou n'est plus là) : on revient à l'ordre proposé.
  if (f.courant && !ordre(p, s).some((c) => c.cle === f.courant && !c.joue)) delete f.courant;
  const a = actif(p, s);
  const cle = a ? `${f.round}:${a.cle}` : '';
  if (cle === f.actif) return;
  f.actif = cle;
  if (a?.genre === 'pj') {
    if (f.reacPj) delete f.reacPj[a.id];
    p.choisi = a.id;
  }
}

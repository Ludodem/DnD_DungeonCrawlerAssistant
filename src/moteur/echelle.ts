import { de } from './hasard';
import type { Base, Reglages } from './types';

/* L'échelle : les chiffres d'un monstre ordinaire selon le niveau du groupe. Chaque monstre les module. */

/** Le renfort des monstres ordinaires à partir du niveau 5. */
export const PALIER = { niveau: 5, pv: 1.25, degats: 1.15 };

export function base(L: number): Base {
  // À partir du niveau 5, les PJ changent de catégorie (attaque supplémentaire, sorts de niveau 3) : les monstres aussi.
  const palier = L >= PALIER.niveau;
  return {
    atk: 3 + Math.floor(L / 2),
    dd: 11 + Math.floor(L / 2),
    ca: 12 + Math.floor(L / 4),
    pv: Math.round((8 + 7 * L) * (palier ? PALIER.pv : 1)),
    degats: (3 + 1.6 * L) * (palier ? PALIER.degats : 1),
    hi: 3 + Math.floor(L / 2),
    mid: 1 + Math.floor(L / 3),
    lo: -1,
  };
}

export const DIFF: Record<Reglages['difficulte'], { pv: number; nom: string }> = {
  doux: { pv: 0.85, nom: 'Tranquille' },
  std: { pv: 1, nom: 'Standard' },
  rude: { pv: 1.2, nom: 'Rude' },
};

/*
 * Le budget d'XP d'un combat, par personnage (SRD 5.2.1, table « XP Budget per Character ») :
 * difficulté faible, modérée, élevée. Tranquille, Standard et Rude s'y calent dans cet ordre.
 */
const BUDGET_XP: [number, number, number][] = [
  [50, 75, 100],
  [100, 150, 200],
  [150, 225, 400],
  [250, 375, 500],
  [500, 750, 1100],
  [600, 1000, 1400],
  [750, 1300, 1700],
  [1000, 1700, 2100],
  [1300, 2000, 2600],
  [1600, 2300, 3100],
];
const COLONNE: Record<Reglages['difficulte'], number> = { doux: 0, std: 1, rude: 2 };
/** Le budget d'XP d'un combat pour tout le groupe, à la difficulté choisie. */
export function budgetXp(c: Pick<Reglages, 'n' | 'niveau' | 'difficulte'>): number {
  return c.n * BUDGET_XP[Math.max(1, Math.min(10, c.niveau)) - 1][COLONNE[c.difficulte]];
}

/*
 * `extra` : ce qu'un coup critique ajoute. Règle de la table : les dégâts normaux, plus le maximum de tous
 * les dés de l'attaque (1d8 + 3 + 1d4 devient 1d8 + 3 + 1d4 + 8 + 4).
 */
/** Lance des d6 autour d'une moyenne visée. */
export function lancerDegats(moyenne: number): { total: number; extra: number } {
  const moy = Math.max(1, moyenne);
  const fixe = Math.round(moy * 0.4);
  const n = Math.max(1, Math.round((moy - fixe) / 3.5));
  let total = fixe;
  let extra = 0;
  for (let i = 0; i < n; i++) total += de(6);
  extra = 6 * n;
  return { total: Math.max(1, total), extra };
}

/** Ce qu'inflige une zone dangereuse à ce niveau : un nombre de d6 et le DD pour n'en prendre que la moitié. */
export function regleDanger(niveau: number): { des: number; dd: number } {
  const B = base(niveau);
  return { des: Math.max(1, Math.round((B.degats * 0.6) / 3.5)), dd: B.dd };
}

const termes = (des: string): { n: number; faces: number }[] =>
  des
    .replace(/\s/g, '')
    .split('+')
    .map((t) => {
      const m = /^(\d+)d(\d+)$/.exec(t);
      return m ? { n: Number(m[1]), faces: Number(m[2]) } : { n: Number(t) || 0, faces: 1 };
    });

/** Lance des dés écrits « 2d6+3 » ou « 2d10+4d6 ». `extra` : les mêmes dés relancés, pour un coup critique. */
export function lancer(des: string): { total: number; extra: number } {
  let total = 0;
  let extra = 0;
  for (const t of termes(des)) {
    if (t.faces === 1) total += t.n;
    else
      for (let i = 0; i < t.n; i++) {
        total += de(t.faces);
        extra += t.faces;
      }
  }
  return { total: Math.max(1, total), extra };
}
/** La moyenne de dés écrits. */
export const moyenne = (des: string): number => termes(des).reduce((a, t) => a + (t.n * (t.faces + 1)) / 2, 0);

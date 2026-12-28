import { de } from './hasard';
import type { Base, Reglages } from './types';

/* L'échelle : les chiffres d'un monstre ordinaire selon le niveau du groupe. Chaque monstre les module. */

export function base(L: number): Base {
  return {
    atk: 3 + Math.floor(L / 2),
    dd: 11 + Math.floor(L / 2),
    ca: 12 + Math.floor(L / 4),
    pv: 8 + 7 * L,
    degats: 3 + 1.6 * L,
    hi: 3 + Math.floor(L / 2),
    mid: 1 + Math.floor(L / 3),
    lo: -1,
  };
}

export const DIFF: Record<Reglages['difficulte'], { budget: number; pv: number; nom: string }> = {
  doux: { budget: 0.9, pv: 0.85, nom: 'Tranquille' },
  std: { budget: 1.25, pv: 1, nom: 'Standard' },
  rude: { budget: 1.7, pv: 1.2, nom: 'Rude' },
};

/** Lance des d6 autour d'une moyenne visée. `extra` : les dés en plus d'un coup critique. */
export function lancerDegats(moyenne: number): { total: number; extra: number } {
  const moy = Math.max(1, moyenne);
  const fixe = Math.round(moy * 0.4);
  const n = Math.max(1, Math.round((moy - fixe) / 3.5));
  let total = fixe;
  let extra = 0;
  for (let i = 0; i < n; i++) {
    total += de(6);
    extra += de(6);
  }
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
        extra += de(t.faces);
      }
  }
  return { total: Math.max(1, total), extra };
}
/** La moyenne de dés écrits. */
export const moyenne = (des: string): number => termes(des).reduce((a, t) => a + (t.n * (t.faces + 1)) / 2, 0);

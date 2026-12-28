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

/** Lance des dés écrits « 2d6+3 ». `extra` : les mêmes dés relancés, pour un coup critique. */
export function lancer(des: string): { total: number; extra: number } {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(des.replace(/\s/g, ''));
  if (!m) return { total: 0, extra: 0 };
  let total = Number(m[3] ?? 0);
  let extra = 0;
  for (let i = 0; i < Number(m[1]); i++) {
    total += de(Number(m[2]));
    extra += de(Number(m[2]));
  }
  return { total: Math.max(1, total), extra };
}

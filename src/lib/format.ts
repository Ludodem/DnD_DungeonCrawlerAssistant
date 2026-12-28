import type { Carac, Monstre } from '../moteur/types';

export const TYPES_DEGATS = ['contondant', 'perforant', 'tranchant', 'feu', 'froid', 'foudre', 'tonnerre', 'acide', 'poison', 'nécrotique', 'radiant', 'psychique', 'force'];
export const CARACS: [Carac, string][] = [['for', 'FOR'], ['dex', 'DEX'], ['con', 'CON'], ['int', 'INT'], ['sag', 'SAG'], ['cha', 'CHA']];

/** « dégâts contondants », « dégâts de feu », « dégâts d'acide ». */
export function degatsDe(type: string): string {
  if (type.includes(' ')) return `dégâts ${type}`;
  if (type === 'acide') return "dégâts d'acide";
  if (['feu', 'froid', 'foudre', 'tonnerre', 'poison', 'force'].includes(type)) return `dégâts de ${type}`;
  return `dégâts ${type}s`;
}

/** L'état visible d'un monstre : un palier (0 à 5) et son nom. Les PV restent cachés. */
export function etatPv(m: Monstre): [number, string] {
  if (m.parti) return [5, 'Parti'];
  if (m.mort) return [5, 'Hors de combat'];
  const r = m.pv / m.pvMax;
  return r >= 1 ? [0, 'Indemne'] : r > 0.75 ? [1, 'Égratigné'] : r > 0.5 ? [2, 'Blessé'] : r > 0.25 ? [3, 'Mal en point'] : [4, 'Presque à terre'];
}

export const metres = (cases: number): string => String(cases * 1.5).replace('.', ',');
export const positif = (v: number | null | undefined): v is number => typeof v === 'number' && v > 0;

import { DEFS } from '../contenu';
import { base, moyenne } from './echelle';
import type { CtxTour, DefMonstre, Monstre, Partie } from './types';

/*
 * Les monstres sont inventés et suivent le niveau du groupe : ils n'ont pas de CR officiel.
 * On leur en estime un à partir de leurs chiffres réels, par la méthode du Dungeon Master's Guide
 * (un rang défensif d'après les PV et la CA, un rang offensif d'après les dégâts par round et le
 * bonus d'attaque, puis la moyenne des deux).
 */

/* Un rang par CR : 0, 1/8, 1/4, 1/2, puis 1 à 20. */
const NOMS = ['0', '1/8', '1/4', '1/2'];
export const nomCr = (rang: number): string => NOMS[rang] ?? String(rang - 3);
const XP = [10, 25, 50, 100, 200, 450, 700, 1100, 1800, 2300, 2900, 3900, 5000, 5900, 7200, 8400, 10000, 11500, 13000, 15000, 18000, 20000, 22000, 25000];
/*
 * PV par CR : relevés sur les 329 créatures du SRD 5.2.1 (médianes : 9 PV au CR 1/8, 26 au CR 1, 45 au CR 2,
 * 65 au CR 3, 104 au CR 5, 178 au CR 10). Chaque seuil est à mi-chemin entre deux médianes. La table du
 * Dungeon Master's Guide de 2014 demandait bien plus de PV et sous-estimait les petits monstres d'un ou deux rangs.
 */
const PV_MAX = [6, 11, 17, 23, 35, 55, 70, 90, 113, 125, 140, 155, 170, 188, 205, 220, 235, 250, 265, 280, 295, 310, 325, 400];
const DEGATS_MAX = [1, 3, 5, 8, 14, 20, 26, 32, 38, 44, 50, 56, 62, 68, 74, 80, 86, 92, 98, 104, 110, 116, 122, 140];
const CA = [13, 13, 13, 13, 13, 13, 13, 14, 15, 15, 15, 16, 16, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19];
const ATK = [3, 3, 3, 3, 3, 3, 4, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8, 9, 10, 10, 10, 10];

const borne = (rang: number): number => Math.max(0, Math.min(XP.length - 1, rang));
function rangDe(table: number[], valeur: number): number {
  const i = table.findIndex((max) => valeur <= max);
  return i < 0 ? table.length - 1 : i;
}

/** Le rang de CR d'une créature d'après ses quatre chiffres. Deux points d'écart de CA ou d'attaque valent un rang. */
export function estimerRang(pv: number, ca: number, degatsParRound: number, attaque: number): number {
  const d = rangDe(PV_MAX, pv);
  const defensif = borne(d + Math.trunc((ca - CA[d]) / 2));
  const o = rangDe(DEGATS_MAX, degatsParRound);
  const offensif = borne(o + Math.trunc((attaque - ATK[o]) / 2));
  return borne(Math.round((defensif + offensif) / 2));
}

/**
 * Les dégâts moyens par round d'un monstre : on déroule son script douze tours, la seconde moitié
 * blessé, sans lancer de dés. Une attaque de zone compte pour deux cibles ; entre deux options
 * (« si… sinon… »), on retient la plus forte.
 */
export function degatsParRound(def: DefMonstre, L: number, np: number): number {
  const B = base(L);
  const TOURS = 12;
  const fictif: Monstre = { id: '', type: '', label: '', pv: 1, pvMax: 1, tour: 0, joue: 0, dernier: null, msg: '', note: '', pos: null };
  let total = 0;
  for (let n = 0; n < TOURS; n++) {
    const options = [0];
    const plus = (x: number) => void (options[options.length - 1] += x);
    const T: CtxTour = {
      n,
      sang: n >= TOURS / 2,
      L,
      np,
      B,
      move() {},
      info() {},
      sign() {},
      cond: () => void options.push(0),
      atk: (_nom, mult) => plus(B.degats * def.degatsM * mult),
      save: (_nom, _zone, _carac, _dd, mult, _type, _echec, _moitie, cibles = 2) => plus(B.degats * def.degatsM * mult * cibles),
      spawn() {},
      mem: {},
      allieBlesse: false,
      frappe: (_nom, _bonus, degats) => plus(degats.reduce((a, [des]) => a + moyenne(des), 0)),
      jet: (_nom, _zone, _carac, _dd, des, _type, _echec, _moitie, cibles = 2) => plus(des ? moyenne(des) * cibles : 0),
      concentrer() {},
      benir() {},
      soigner() {},
    };
    def.tour(T, fictif);
    total += Math.max(...options);
  }
  return (total / TOURS) * (def.tpr ?? 1);
}

/** CR estimé et XP d'un type de monstre pour ce groupe, à partir de ses PV nominaux. */
export function valeurType(p: Partie, type: string, pv: number): { cr: string; xp: number } {
  const def = DEFS[type];
  // Un monstre repris du SRD a son CR officiel.
  if (def.fixe) return { cr: def.fixe.cr, xp: def.fixe.xp };
  const B = base(p.reglages.niveau);
  // Beaucoup de résistances ou d'insensibilités : il tient plus longtemps que ses PV ne le disent.
  const solide = def.res.length >= 3 || def.imm.length >= 3 ? 1.5 : 1;
  const rang = estimerRang(pv * solide, B.ca + def.caM, degatsParRound(def, p.reglages.niveau, p.reglages.n), B.atk);
  return { cr: nomCr(rang), xp: XP[rang] };
}

/** La valeur d'un monstre précis. Les parties enregistrées avant le calcul d'XP n'ont pas la valeur notée : on l'estime. */
export function valeur(p: Partie, m: Monstre): { cr: string; xp: number } {
  return m.xp != null && m.cr ? { cr: m.cr, xp: m.xp } : valeurType(p, m.type, m.pvMax);
}

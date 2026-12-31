import { CONSOMMABLES, DEFS, FAMILLES, themeDe } from '../contenu';
import { base, DIFF } from './echelle';
import { composer, compositionBoss, pvNominaux } from './generation';
import { type Alea, choisir, entier, hacher, melanger, mulberry } from './hasard';
import type { Lot, Objet, Partie, Rarete } from './types';
import { valeurType } from './xp';

/*
 * Les trésors, calibrés sur les repères du jeu.
 *
 * Nombre d'objets magiques : le Dungeon Master's Guide 2024 (table « Magic Items Awarded by Level »)
 * prévoit, pour un groupe de quatre, 11 objets du niveau 1 au niveau 4 et 34 du niveau 5 au niveau 10
 * (chiffres relus sur le livre). L'outil en tire un rythme par niveau gagné, et donne à chaque donjon
 * la part qui correspond à l'XP qu'il rapporte. Cette traduction en « objets par donjon » est propre à l'outil.
 *
 * Excédent : le livre admet qu'une aventure contienne 25 % d'objets de plus que la table, parce que
 * certains ne seront pas trouvés. C'est le cas ici (caches, coffres laissés) : l'outil l'applique.
 *
 * Rareté : les seuils du d100 de la table de rareté aléatoire du livre, par tranche de niveaux.
 */
export const EXCEDENT = 1.25;

/** XP à gagner pour passer du niveau N au suivant (SRD 5.2.1, table Character Advancement). */
export const XP_POUR_MONTER = [0, 300, 600, 1800, 3800, 7500, 9000, 11000, 14000, 16000, 21000];
export const RARETES: Rarete[] = ['commun', 'peu commun', 'rare', 'très rare'];
const EN_ANGLAIS: Record<Rarete, string> = { commun: 'Common', 'peu commun': 'Uncommon', rare: 'Rare', 'très rare': 'Very Rare' };
/** Part des objets qui sont des consommables nommés par l'outil ; les autres se tirent dans le livre. */
const PART_CONSOMMABLE: Record<Rarete, number> = { commun: 0.75, 'peu commun': 0.4, rare: 0.25, 'très rare': 0 };

/** Objets par niveau gagné (pour un groupe de quatre) et part de chaque rareté sur 100. */
export function rythme(niveau: number): { parNiveau: number; poids: number[] } {
  return niveau <= 4 ? { parNiveau: 11 / 4, poids: [54, 37, 9, 0] } : { parNiveau: 34 / 6, poids: [30, 51, 17, 2] };
}

/** L'XP de tous les ennemis du donjon, s'ils sont tous vaincus (sans les patrouilles ni les renforts). */
export function xpDuDonjon(p: Partie): number {
  const c = p.reglages;
  const B = base(c.niveau);
  let total = 0;
  for (const s of p.salles) {
    const parts = s.genre === 'combat' ? composer(p, s) : s.genre === 'boss' ? compositionBoss(p) : [];
    for (const part of parts) {
      total += valeurType(p, part.type, pvNominaux(p, s, part.type)).xp * part.n;
    }
  }
  return total;
}

/** Combien d'objets magiques ce donjon contient, excédent compris. Toujours au moins un, jamais plus de six. */
export function objetsAttendus(p: Partie): number {
  const c = p.reglages;
  const partDeNiveau = xpDuDonjon(p) / c.n / XP_POUR_MONTER[Math.min(10, c.niveau)];
  return partDeNiveau * rythme(c.niveau).parNiveau * (c.n / 4) * EXCEDENT;
}
function nombreObjets(p: Partie, r: Alea): number {
  const attendu = objetsAttendus(p);
  return Math.max(1, Math.min(6, Math.floor(attendu) + (r() < attendu % 1 ? 1 : 0)));
}

export function tirerObjet(r: Alea, p: Partie): Objet {
  const { poids } = rythme(p.reglages.niveau);
  let tirage = r() * poids.reduce((a, x) => a + x, 0);
  const rarete = RARETES[poids.findIndex((x) => (tirage -= x) < 0)] ?? 'commun';
  const nommes = CONSOMMABLES[rarete] ?? [];
  if (nommes.length && r() < PART_CONSOMMABLE[rarete]) return { ...choisir(r, nommes), rarete };
  const famille = r() < 0.6 ? themeDe(p).famille : choisir(r, FAMILLES);
  return { n: `Objet magique ${rarete}`, t: `À tirer dans le Dungeon Master's Guide : table « ${famille} », rareté ${rarete} (${EN_ANGLAIS[rarete]}).`, rarete };
}

/**
 * Place les trésors du donjon : le lot du boss, un ou deux coffres en vue, quelques caches, un peu d'or
 * sur certains ennemis. Le meilleur objet magique est chez le boss ; les autres vont dans les coffres, puis les caches.
 */
export function repartirTresors(p: Partie): void {
  const c = p.reglages;
  const theme = themeDe(p);
  const r = mulberry(hacher(`${theme.id}|${c.graine.toUpperCase()}|${c.longueur}|tresor`));
  const or = (m: number) => Math.round(((15 + entier(r, 2, 20)) * c.niveau * m) / 5) * 5;
  const boss = p.salles.find((s) => s.genre === 'boss')!;
  const autres = p.salles.filter((s) => s.genre !== 'entree' && s.genre !== 'boss');
  const rang = (o: Objet) => RARETES.indexOf(o.rarete ?? 'commun');

  // Le meilleur objet du donjon est chez le boss.
  const objets = Array.from({ length: nombreObjets(p, r) }, () => tirerObjet(r, p)).sort((a, b) => rang(b) - rang(a));
  boss.butin = { or: or(3), objets: [objets.shift()!] };

  const nbCoffres = c.longueur === 'expedition' ? 3 : c.longueur === 'long' ? 2 : c.longueur === 'moyen' ? 1 : r() < 0.6 ? 1 : 0;
  const nbCaches = c.longueur === 'expedition' ? 4 : c.longueur === 'long' ? 3 : c.longueur === 'moyen' ? 2 : 1;
  const ordre = melanger(r, autres);
  const avecCoffre = ordre.slice(0, nbCoffres);
  const avecCache = ordre.slice(nbCoffres, nbCoffres + nbCaches);
  for (const s of avecCoffre) s.coffre = { genre: choisir(r, ['simple', 'verrou', 'verrou', 'piege'] as const), ouvert: false, lot: { or: or(1.2), objets: [] } };
  for (const s of avecCache) {
    s.cache = { dd: choisir(r, [10, 13, 16]), or: or(0.6), objets: [] };
    // Une cache sur deux se devine à un détail de la salle ; les autres ne se trouvent qu'en fouillant.
    if (r() < 0.5) s.texte += ` ${choisir(r, theme.indices)}`;
  }
  for (const s of autres) if (s.genre === 'combat' && r() < 0.6) s.butin = { or: or(0.8), objets: [] };
  for (const s of autres) if (s.curiosite?.effet === 'reserve') s.curiosite.or = or(1);
  for (const s of autres) if (s.scene) s.scene.or = or(1);
  for (const s of autres) if (s.corps) s.corps.or = or(theme.corps?.[s.corps.i].or ?? 0);

  const contenants: Lot[] = [...avecCoffre.map((s) => s.coffre!.lot), ...avecCache.map((s) => s.cache!), boss.butin];
  objets.forEach((o, i) => contenants[i % contenants.length].objets!.push(o));
}

/** Tous les lots du donjon, pour le bilan. */
export function lots(p: Partie): Lot[] {
  return p.salles.flatMap((s) => [s.butin, s.cache, s.coffre?.lot].filter((l): l is Lot => !!l));
}

import type { Fait, Partie, Savoir } from './types';

/*
 * Les statistiques des personnages, tirées du journal de la partie. Une « attaque » regroupe tous les dégâts
 * d'un même coup (une boule de feu sur trois ennemis compte pour une attaque). Les dégâts comptés sont ceux que
 * l'ennemi a réellement encaissés, résistances et points faibles compris.
 */

export interface AttaqueNotee {
  /** Un montant par ennemi touché. */
  montants: number[];
  total: number;
  types: string[];
  nom?: string;
  effets: Savoir[];
}
export interface TourNote {
  combat: number;
  salle: string;
  round: number;
  attaques: AttaqueNotee[];
  total: number;
}
export interface StatsPerso {
  id: string;
  nom: string;
  joueur?: string;
  degats: number;
  attaques: number;
  parAttaque: number;
  /** Dégâts divisés par le nombre de tours de combat joués par le groupe. */
  parTour: number;
  /** Part des dégâts du groupe, de 0 à 1. */
  part: number;
  meilleureAttaque: (AttaqueNotee & { combat: number; round: number }) | null;
  meilleurTour: TourNote | null;
  subis: number;
  soins: number;
  ko: number;
  tues: number;
  plusFort: { nom: string; cr: string; xp: number } | null;
  detail: TourNote[];
}
export interface Stats {
  persos: StatsPerso[];
  /** Ce que la table a saisi sans désigner personne. */
  anonyme: StatsPerso | null;
  degats: number;
  /** Tours de combat joués, tous combats confondus. */
  tours: number;
}

const ANONYME = '';

export function statistiques(p: Partie): Stats {
  const journal = p.journal ?? [];
  // Tours joués : pour chaque combat, le plus haut tour atteint.
  const dernierTour = new Map<number, number>();
  const voir = (combat: number, round: number) => combat && dernierTour.set(combat, Math.max(dernierTour.get(combat) ?? 0, round));
  for (const f of journal) voir(f.combat, f.round);
  for (const s of p.salles) if (s.combat?.num) voir(s.combat.num, s.combat.round);
  const tours = [...dernierTour.values()].reduce((a, x) => a + x, 0);

  const pour = (id: string, nom: string, joueur?: string): StatsPerso => {
    const miens = journal.filter((f) => (f.pj ?? ANONYME) === id);
    const parTour = new Map<string, TourNote & { parAttaque: Map<number, AttaqueNotee> }>();
    for (const f of miens) {
      if (f.k !== 'degats') continue;
      const cle = `${f.combat}:${f.round}`;
      let t = parTour.get(cle);
      if (!t) parTour.set(cle, (t = { combat: f.combat, salle: p.salles[f.salle]?.nom ?? '', round: f.round, attaques: [], total: 0, parAttaque: new Map() }));
      let a = t.parAttaque.get(f.attaque);
      if (!a) {
        t.parAttaque.set(f.attaque, (a = { montants: [], total: 0, types: [], effets: [] }));
        t.attaques.push(a);
      }
      a.montants.push(f.montant);
      a.total += f.montant;
      t.total += f.montant;
      if (f.type && !a.types.includes(f.type)) a.types.push(f.type);
      if (f.nom) a.nom = f.nom;
      if (f.effet && !a.effets.includes(f.effet)) a.effets.push(f.effet);
    }
    const detail: TourNote[] = [...parTour.values()].map(({ parAttaque: _, ...t }) => t).sort((a, b) => a.combat - b.combat || a.round - b.round);
    const attaques = detail.flatMap((t) => t.attaques.map((a) => ({ ...a, combat: t.combat, round: t.round })));
    const degats = detail.reduce((a, t) => a + t.total, 0);
    const somme = (k: 'subi' | 'soin') => miens.reduce((a, f) => a + (f.k === k ? f.montant : 0), 0);
    const tues = miens.filter((f): f is Extract<Fait, { k: 'tue' }> => f.k === 'tue');
    const plusFort = tues.reduce<StatsPerso['plusFort']>((m, f) => (!m || f.xp > m.xp ? { nom: f.nom, cr: f.cr, xp: f.xp } : m), null);
    return {
      id,
      nom,
      joueur,
      degats,
      attaques: attaques.length,
      parAttaque: attaques.length ? degats / attaques.length : 0,
      parTour: tours ? degats / tours : 0,
      part: 0,
      meilleureAttaque: attaques.reduce<StatsPerso['meilleureAttaque']>((m, a) => (!m || a.total > m.total ? a : m), null),
      meilleurTour: detail.reduce<TourNote | null>((m, t) => (!m || t.total > m.total ? t : m), null),
      subis: somme('subi'),
      soins: somme('soin'),
      ko: miens.filter((f) => f.k === 'ko').length,
      tues: tues.length,
      plusFort,
      detail,
    };
  };

  const persos = (p.persos ?? []).map((x) => pour(x.id, x.nom, x.joueur));
  const sans = pour(ANONYME, 'Non attribué');
  const degats = persos.reduce((a, x) => a + x.degats, 0) + sans.degats;
  for (const x of [...persos, sans]) x.part = degats ? x.degats / degats : 0;
  return { persos, anonyme: sans.degats || sans.tues ? sans : null, degats, tours };
}

const nombre = (x: number): string => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','));

/** « 22 + 33 + 15 feu (Boule de feu) ». */
export function texteAttaque(a: AttaqueNotee): string {
  return `${a.montants.join(' + ')}${a.types.length ? ` ${a.types.join(' et ')}` : ''}${a.nom ? ` (${a.nom})` : ''}`;
}
/** « Combat 1, tour 1 : 22 + 33 + 15 feu (Boule de feu) ; 12 tranchant = 82 ». */
export function texteTour(t: TourNote): string {
  const ou = t.combat ? `Combat ${t.combat}, tour ${t.round}` : 'Hors combat';
  const plusieurs = t.attaques.length > 1 || t.attaques[0].montants.length > 1;
  return `${ou} : ${t.attaques.map(texteAttaque).join(' ; ')}${plusieurs ? ` = ${t.total}` : ''}`;
}

/** Le résumé en texte, à coller dans le suivi du groupe. */
export function resume(p: Partie, titre: string): string {
  const s = statistiques(p);
  const lignes = [`${titre} : ${p.reglages.n} PJ niveau ${p.reglages.niveau}, ${s.tours} tour${s.tours > 1 ? 's' : ''} de combat, ${s.degats} dégâts infligés`];
  for (const x of [...s.persos, ...(s.anonyme ? [s.anonyme] : [])]) {
    lignes.push('');
    lignes.push(`${x.nom}${x.joueur ? ` (${x.joueur})` : ''}`);
    lignes.push(`  Dégâts infligés : ${x.degats} en ${x.attaques} attaque${x.attaques > 1 ? 's' : ''} (${nombre(x.parAttaque)} par attaque, ${nombre(x.parTour)} par tour)`);
    if (x.meilleureAttaque) lignes.push(`  Meilleure attaque : ${x.meilleureAttaque.total} (${texteAttaque(x.meilleureAttaque)})`);
    if (x.meilleurTour) lignes.push(`  Meilleur tour : ${x.meilleurTour.total}`);
    lignes.push(`  Dégâts subis : ${x.subis} · soins donnés : ${x.soins} · tombé à 0 PV : ${x.ko} fois`);
    lignes.push(`  Ennemis tués : ${x.tues}${x.plusFort ? ` (le plus fort : ${x.plusFort.nom}, CR ${x.plusFort.cr})` : ''}`);
    for (const t of x.detail) lignes.push(`  ${texteTour(t)}`);
  }
  return lignes.join('\n');
}

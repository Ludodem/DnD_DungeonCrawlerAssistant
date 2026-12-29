import { DEFS, THEMES, themeDe } from '../contenu';
import { ajouterMonstres, attaqueOpportunite, caDe, estBeni, finirCombat, finirConcentration, gagner, infligerDegats, jouerTour, lancerCombat, modSauvegarde, texteLot, verifierFin, vivant } from './combat';
import { base, lancerDegats } from './echelle';
import { caseDePorte, composer, composerPatrouille, compositionBoss, DIRS, generer, ORDRE_DIRS } from './generation';
import { repartirTresors } from './tresor';
import { de } from './hasard';
import type { Carac, Dir, Monstre, Partie, Reglages, Salle } from './types';

/* La partie et tout ce que la table peut y faire. Chaque action modifie la partie en place. */

export const NOMS_CARAC: Record<Carac, string> = { for: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', sag: 'Sagesse', cha: 'Charisme' };

export function nouvellePartie(voulu: Reglages): Partie {
  const reglages: Reglages = { ...voulu, theme: THEMES[voulu.theme] ? voulu.theme : 'saline' };
  const p: Partie = { v: 2, reglages, salles: generer(reglages), ici: 0, depuis: null, or: 0, butin: [], clef: false, plan: false, connu: {}, gagne: false, annonce: '', ordre: 1, arbitre: false };
  Object.assign(p.salles[0], { exploree: true, faite: true, ordre: 1 });
  repartirTresors(p);
  return p;
}

export const salleIci = (p: Partie): Salle => p.salles[p.ici];
const monstre = (p: Partie, id: string): Monstre | undefined => salleIci(p).combat?.monstres.find((m) => m.id === id);

function entrer(p: Partie, s: Salle, depuis: Dir): void {
  p.ici = s.id;
  p.depuis = depuis;
  if (s.exploree) return;
  s.exploree = true;
  s.ordre = ++p.ordre;
  if (s.genre === 'combat') lancerCombat(p, s, composer(p, s));
  if (s.genre === 'boss') lancerCombat(p, s, compositionBoss(p));
}
function deverrouiller(p: Partie, s: Salle, dir: Dir): void {
  const porte = s.portes[dir]!;
  porte.verrou = false;
  p.salles[porte.vers].portes[DIRS[dir].o]!.verrou = false;
}

/* ---------- se déplacer ---------- */

/** Passe une porte. Renvoie « verrou » si elle est fermée et que le groupe n'a pas la clef. */
export function aller(p: Partie, dir: Dir): 'ok' | 'verrou' {
  const s = salleIci(p);
  const porte = s.portes[dir];
  if (!porte) return 'ok';
  if (porte.verrou) {
    if (!p.clef) return 'verrou';
    deverrouiller(p, s, dir);
    p.annonce = 'La clef du contremaître ouvre la porte.';
  }
  entrer(p, p.salles[porte.vers], DIRS[dir].o);
  return 'ok';
}
/** La table déclare la porte ouverte (crochetée, enfoncée, ou décision de l'arbitre). */
export function forcerPorte(p: Partie, dir: Dir): void {
  const s = salleIci(p);
  if (!s.portes[dir]) return;
  deverrouiller(p, s, dir);
  entrer(p, p.salles[s.portes[dir]!.vers], DIRS[dir].o);
}

/* ---------- combat ---------- */

export function roundSuivant(p: Partie): void {
  const f = salleIci(p).combat;
  if (!f) return;
  f.round++;
  for (const m of f.monstres) {
    m.joue = 0;
    // On ne garde d'un round à l'autre que les signes annonciateurs.
    if (m.dernier) {
      m.dernier = m.dernier.filter((l) => l.k === 'sign');
      if (!m.dernier.length) m.dernier = null;
    }
  }
}
export function tourMonstre(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (m) jouerTour(p, salleIci(p), m);
}
export function degats(p: Partie, id: string, montant: number, type: string): void {
  const m = monstre(p, id);
  if (m && montant > 0) infligerDegats(p, salleIci(p), m, montant, type);
}
export function soin(p: Partie, id: string, montant: number): void {
  const m = monstre(p, id);
  if (!m || !(montant > 0)) return;
  m.pv = Math.min(m.pvMax, m.pv + montant);
  m.msg = `Récupère ${montant} PV.`;
}
export function touche(p: Partie, id: string, total: number): void {
  const m = monstre(p, id);
  if (!m) return;
  const def = DEFS[m.type];
  const ca = caDe(p, m);
  const mem = (m.mem ??= {});
  if (total < ca) m.msg = `Un ${total} ne le touche pas.`;
  else if (def.bouclier && !m.reaction && !mem.bouclierActif && (mem.bouclier ?? 0) < def.bouclier && total < ca + 5) {
    // Réaction : le Bouclier dévie cette attaque et tient jusqu'à son prochain tour.
    mem.bouclier = (mem.bouclier ?? 0) + 1;
    mem.bouclierActif = 1;
    m.reaction = true;
    m.msg = `Il lève la main : Bouclier ! Sa CA passe à ${ca + 5} jusqu'à son prochain tour, et ce ${total} ne le touche plus.`;
  } else m.msg = `Un ${total} le touche, il ne peut rien y faire.`;
}

/** Un PJ sort de son allonge sans se désengager : il frappe, s'il a encore sa réaction et de quoi frapper au corps à corps. */
export function opportunite(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m || !vivant(m)) return;
  if (m.reaction) {
    m.msg = 'Il a déjà utilisé sa réaction ce round.';
    return;
  }
  const lignes = attaqueOpportunite(p, salleIci(p), m);
  if (!lignes) return;
  m.reaction = true;
  m.reac = lignes;
  m.msg = '';
}

/** La table note qu'il a dépensé (ou retrouvé) sa réaction : une réaction décrite dans ses traits, ou une erreur à corriger. */
export function basculerReaction(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  m.reaction = !m.reaction;
  if (!m.reaction) delete m.reac;
}
export function jetSauvegarde(p: Partie, id: string, carac: Carac): void {
  const m = monstre(p, id);
  if (!m) return;
  const r = de(20);
  const beni = estBeni(salleIci(p), m) ? de(4) : 0;
  m.msg = `Sauvegarde de ${NOMS_CARAC[carac]} : ${r + modSauvegarde(p, m, carac) + beni}${r === 20 ? ' (20 naturel)' : r === 1 ? ' (1 naturel)' : ''}${beni ? `, Bénédiction comprise` : ''}.`;
}
/** La table constate que le sort a pris fin (cible libérée, effet dissipé…). */
export function finConcentration(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  const sort = finirConcentration(salleIci(p), m);
  if (sort) m.msg = `${sort} prend fin.`;
}
export function horsCombat(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  m.pv = 0;
  m.mort = true;
  finirConcentration(salleIci(p), m);
  m.msg = 'Mis hors de combat par la table.';
  verifierFin(p, salleIci(p));
}
export function retirer(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  m.parti = true;
  finirConcentration(salleIci(p), m);
  m.msg = 'Retiré du combat.';
  verifierFin(p, salleIci(p));
}
export function clore(p: Partie): void {
  const s = salleIci(p);
  if (!s.combat || s.combat.fini) return;
  for (const m of s.combat.monstres) if (vivant(m)) m.parti = true;
  finirCombat(p, s, true);
}
export function ajouter(p: Partie, type: string): void {
  const s = salleIci(p);
  if (s.combat && DEFS[type]) ajouterMonstres(p, s, type, 1, false);
}
export function noter(p: Partie, id: string, note: string): void {
  const m = monstre(p, id);
  if (m) m.note = note;
}

/* ---------- pièges ---------- */

export const ddPerception = (p: Partie): number => 12 + Math.floor(p.reglages.niveau / 3);

function declencher(p: Partie, s: Salle): void {
  const B = base(p.reglages.niveau);
  Object.assign(s.piege!, { etape: 'declenche', degats: lancerDegats(B.degats * themeDe(p).pieges[s.piege!.id].mult).total, dd: B.dd });
}
export function piegePerception(p: Partie, valeur: number): void {
  const s = salleIci(p);
  if (!s.piege || !(valeur > 0)) return;
  if (valeur >= ddPerception(p)) s.piege.etape = 'vu';
  else declencher(p, s);
}
export function piegeRate(p: Partie): void {
  const s = salleIci(p);
  if (s.piege) declencher(p, s);
}
/** Le piège est derrière le groupe : contourné, neutralisé, subi ou ignoré. */
export function piegeRegle(p: Partie, annonce = ''): void {
  const s = salleIci(p);
  if (!s.piege) return;
  s.piege.etape = 'fini';
  s.faite = true;
  p.annonce = annonce;
}

/* ---------- rencontres ---------- */

export const peage = (p: Partie, s: Salle): number => 25 * p.reglages.niveau * (s.rencontre?.double ? 2 : 1);

export type OptionRencontre = 'reussi' | 'rate' | 'intimide' | 'cadeau' | 'payer' | 'attaquer' | 'laisser';

export function rencontre(p: Partie, option: OptionRencontre): void {
  const s = salleIci(p);
  const r = s.rencontre;
  if (!r || r.etape !== 'debut') return;
  const L = p.reglages.niveau;
  const theme = themeDe(p);
  const finir = (issue: string) => {
    r.etape = 'fini';
    r.issue = issue;
    s.faite = true;
  };
  const apprendre = (indice: { chassis: string; degats: string }) => {
    (p.connu[`${theme.id}.${indice.chassis}`] ??= {})[indice.degats] = 'vul';
  };
  if (r.id === 'rescape') {
    const T = theme.rescape;
    if (option === 'reussi' || option === 'cadeau') {
      p.clef = true;
      p.plan = true;
      apprendre(T.indice);
      p.butin.push({ ...theme.clef, salle: s.nom });
      finir(T.gagne);
    } else if (option === 'intimide') {
      p.clef = true;
      p.butin.push({ ...theme.clef, salle: s.nom });
      finir(T.plie);
    } else if (option === 'rate') {
      const B = base(L);
      finir(`${T.rate} Attaque à ${de(20) + B.atk} contre le PJ le plus proche : ${lancerDegats(B.degats).total} dégâts ${T.rateType} si elle touche. ${T.fuite}`);
    } else finir(T.laisse);
    return;
  }
  const T = theme.gardien;
  if (option === 'payer' || option === 'reussi') {
    if (option === 'payer') p.or = Math.max(0, p.or - peage(p, s));
    apprendre(T.indice);
    finir(`${T.accepte} Chaque PJ gagne ${2 * L} PV temporaires. ${T.gagne}`);
  } else if (option === 'rate') {
    r.double = true;
    r.tente = true;
    r.note = T.triche;
  } else if (option === 'attaquer') {
    r.etape = 'combat';
    s.butin = { or: 50 * L, objets: [] };
    lancerCombat(p, s, [{ type: `${theme.id}.gardien`, n: 1 }]);
  } else finir(T.laisse);
}

/* ---------- fouille et butin ---------- */

/**
 * Un PJ fouille la salle : dix minutes de bruit. Sur un 1 au d6, une patrouille arrive (deux au plus
 * par donjon). `d6` ne se précise que dans les tests.
 */
export function fouiller(p: Partie, valeur: number, d6 = de(6)): void {
  const s = salleIci(p);
  if (!(valeur > 0) || s.fouillee) return;
  s.fouillee = true;
  s.trouve = '';
  if (s.cache && !s.cache.pris && valeur >= (s.cache.dd ?? 0)) reveler(p, s);
  if (d6 === 1 && (p.patrouilles ?? 0) < MAX_PATROUILLES) patrouille(p, s);
}
/** L'arbitre décide que le groupe trouve ce qui restait caché. */
export function fouillerTout(p: Partie): void {
  const s = salleIci(p);
  s.fouillee = true;
  if (s.cache && !s.cache.pris) reveler(p, s);
}
function reveler(p: Partie, s: Salle): void {
  gagner(p, s, s.cache!);
  s.trouve = texteLot(s.cache!);
}

export const MAX_PATROUILLES = 2;
/** La porte par laquelle une patrouille arrive : de préférence depuis une salle que le groupe n'a pas encore vue. */
function porteDePatrouille(p: Partie, s: Salle): Dir | null {
  const dirs = ORDRE_DIRS.filter((k) => s.portes[k]);
  const ouvertes = dirs.filter((k) => !s.portes[k]!.verrou);
  const inconnues = ouvertes.filter((k) => !p.salles[s.portes[k]!.vers].exploree);
  const choix = inconnues.length ? inconnues : ouvertes.length ? ouvertes : dirs;
  return choix.length ? choix[de(choix.length) - 1] : null;
}
function patrouille(p: Partie, s: Salle): void {
  p.patrouilles = (p.patrouilles ?? 0) + 1;
  // Une patrouille reste légère : elle ne reprend pas l'échelle de PV du combat de la salle.
  s.echellePv = 1;
  const parts = composerPatrouille(p);
  const dir = porteDePatrouille(p, s);
  const arrivee = dir ? { par: caseDePorte(s, dir, s.portes[dir]!.pos), msg: `Entre par la porte ${DIRS[dir].nom}.` } : undefined;
  if (s.combat) {
    // Un nouveau combat dans la même salle : on repart du round 1, le plan montre où ils se placent.
    s.combat.fini = false;
    s.combat.round = 1;
  } else s.combat = { round: 1, monstres: [], inits: {}, lettres: {}, comptes: {}, seq: 0, fini: false };
  for (const part of parts) ajouterMonstres(p, s, part.type, part.n, false, arrivee);
  p.annonce = dir
    ? `Le bruit de la fouille a attiré une patrouille. Elle entre par la porte ${DIRS[dir].nom} : placez ses pions devant cette porte, comme sur le plan.`
    : 'Le bruit de la fouille a attiré une patrouille.';
}

/* ---------- coffres ---------- */

/**
 * Ouvre le coffre de la salle. Un coffre piégé se déclenche, sauf si quelqu'un l'a examiné avant avec
 * un résultat suffisant. Le verrou, lui, est l'affaire de la table : ouvrir, c'est dire qu'il a cédé.
 */
export function ouvrirCoffre(p: Partie, examen?: number): void {
  const s = salleIci(p);
  const k = s.coffre;
  if (!k || k.ouvert) return;
  k.ouvert = true;
  let debut = '';
  if (k.genre === 'piege') {
    if (examen != null && examen >= ddPerception(p)) debut = "Vous repérez l'aiguille dissimulée dans la serrure et vous l'évitez. ";
    else {
      const B = base(p.reglages.niveau);
      k.piege = { dd: B.dd, degats: lancerDegats(B.degats * 1.2).total };
    }
  }
  gagner(p, s, k.lot);
  k.resultat = `${debut}Dedans : ${texteLot(k.lot)}.`;
}
export function ajusterOr(p: Partie, delta: number): void {
  p.or = Math.max(0, p.or + delta);
}
export function basculerArbitre(p: Partie): void {
  p.arbitre = !p.arbitre;
}

/* ---------- sortie du donjon ---------- */

/** Le groupe quitte le donjon, fini ou non : on passe au bilan. Rien n'est perdu, on peut revenir. */
export function sortir(p: Partie): void {
  p.sorti = true;
}
export function revenir(p: Partie): void {
  p.sorti = false;
}
/** La table corrige le bilan : cet ennemi compte, ou ne compte pas, comme vaincu. */
export function compter(p: Partie, salle: number, id: string, oui: boolean): void {
  const m = p.salles[salle]?.combat?.monstres.find((x) => x.id === id);
  if (m) m.compte = oui;
}
export function compterSalle(p: Partie, salle: number, oui: boolean): void {
  for (const m of p.salles[salle]?.combat?.monstres ?? []) m.compte = oui;
}

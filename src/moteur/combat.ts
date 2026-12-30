import { DEFS } from '../contenu';
import { base, DIFF, lancer, lancerDegats } from './echelle';
import { casesDe } from './decor';
import { caseDePorte, pvNominaux, zoneEn } from './generation';
import { de } from './hasard';
import { bilingue, lireNom } from './sorts';
import type { Carac, CtxTour, DefMonstre, Ligne, Lot, Monstre, Objet, Partie, Salle, Savoir } from './types';
import { valeurType } from './xp';

/* Le combat : l'outil tient les PV et joue les scripts ; la table peut toujours passer outre. */

export const vivant = (m: Monstre): boolean => !m.mort && !m.parti;

/** Les cases où un pion ne peut pas commencer : décor, escalier, ou déjà un ennemi debout. */
function casesPrises(s: Salle): Set<string> {
  const prises = new Set<string>();
  for (const d of s.decors) if (d.t !== 'difficile') for (const [x, y] of casesDe(d)) prises.add(`${x},${y}`);
  for (const z of s.zones) for (const [x, y] of z.escaliers) prises.add(`${x},${y}`);
  for (const m of s.combat?.monstres ?? []) if (m.pos && vivant(m)) prises.add(`${m.pos[0]},${m.pos[1]}`);
  return prises;
}

/** La case libre la plus proche d'une porte, de plain-pied avec elle si possible : pour ceux qui arrivent de dehors. */
function casePresDe(s: Salle, [ox, oy]: [number, number]): [number, number] | null {
  const prises = casesPrises(s);
  const niveau = (x: number, y: number) => zoneEn(s.zones, x, y)?.t ?? '';
  const seuil = niveau(ox, oy);
  let mieux: [number, number] | null = null;
  let score = Infinity;
  for (let x = 0; x < s.l; x++)
    for (let y = 0; y < s.h; y++) {
      if (prises.has(`${x},${y}`)) continue;
      const dx = Math.abs(ox - x);
      const dy = Math.abs(oy - y);
      const v = (niveau(x, y) === seuil ? 0 : 100) + Math.max(dx, dy) + (dx + dy) / 100;
      if (v < score) [mieux, score] = [[x, y], v];
    }
  return mieux;
}

/** Une case de départ libre, plutôt loin de la porte par laquelle le groupe entre. Les tireurs prennent les hauteurs. */
function caseLibre(p: Partie, s: Salle, enHauteur: boolean): [number, number] | null {
  const prises = casesPrises(s);
  const porte = p.depuis ? s.portes[p.depuis] : undefined;
  const e: [number, number] = p.depuis && porte ? caseDePorte(s, p.depuis, porte.pos) : s.entree ? caseDePorte(s, s.entree.dir, s.entree.pos) : [0, 0];
  let cases: [number, number, number][] = [];
  for (let x = 0; x < s.l; x++) for (let y = 0; y < s.h; y++) if (!prises.has(`${x},${y}`)) cases.push([x, y, Math.max(Math.abs(e[0] - x), Math.abs(e[1] - y))]);
  const hautes = enHauteur ? cases.filter(([x, y]) => zoneEn(s.zones, x, y)?.t === 'haut') : [];
  if (hautes.length) cases = hautes;
  else {
    cases.sort((a, b) => b[2] - a[2]);
    cases = cases.slice(0, Math.max(1, Math.ceil(cases.length / 2)));
  }
  const c = cases[Math.floor(Math.random() * cases.length)];
  return c ? [c[0], c[1]] : null;
}

export const numeroDeCombat = (p: Partie): number => (p.combats = (p.combats ?? 0) + 1);

export function lancerCombat(p: Partie, s: Salle, parts: { type: string; n: number }[]): void {
  s.combat = { num: numeroDeCombat(p), round: 1, monstres: [], inits: {}, lettres: {}, comptes: {}, seq: 0, fini: false };
  for (const part of parts) ajouterMonstres(p, s, part.type, part.n, false);
}

/**
 * `enRenfort` : arrivés en cours de combat, ils n'agissent qu'au round suivant.
 * `arrivee` : ils entrent par une porte et se placent au plus près de sa case.
 */
export function ajouterMonstres(p: Partie, s: Salle, type: string, n: number, enRenfort: boolean, arrivee?: { par: [number, number]; msg: string }): void {
  const f = s.combat!;
  const def = DEFS[type];
  const B = base(p.reglages.niveau);
  if (!(type in f.inits)) {
    f.inits[type] = de(20) + def.init;
    f.lettres[type] = String.fromCharCode(65 + Object.keys(f.lettres).length);
    f.comptes[type] = 0;
  }
  const nominal = pvNominaux(p, s, type);
  const v = valeurType(p, type, nominal);
  for (let i = 0; i < n; i++) {
    // Un monstre du SRD a les PV de son bloc ; les autres suivent le niveau du groupe, à 10 % près.
    const pv = def.fixe ? def.fixe.pv : Math.max(1, Math.round(nominal * (0.9 + Math.random() * 0.2)));
    f.monstres.push({
      id: `m${f.seq++}`,
      type,
      label: f.lettres[type] + ++f.comptes[type],
      pv,
      pvMax: pv,
      tour: 0,
      joue: enRenfort ? def.tpr ?? 1 : 0,
      dernier: null,
      msg: enRenfort ? 'Vient de surgir : il agira au prochain round.' : arrivee?.msg ?? '',
      note: '',
      pos: enRenfort ? null : arrivee ? casePresDe(s, arrivee.par) : caseLibre(p, s, !!def.distance),
      cr: v.cr,
      xp: v.xp,
    });
  }
}

export function caDe(p: Partie, m: Monstre): number {
  const def = DEFS[m.type];
  if (def.fixe) return def.fixe.ca + (m.mem?.bouclierActif ? 5 : 0);
  return base(p.reglages.niveau).ca + def.caM - (def.caSang && m.pv <= m.pvMax / 2 ? def.caSang : 0);
}

/** Le modificateur de sauvegarde d'un monstre. */
export function modSauvegarde(p: Partie, m: Monstre, carac: Carac): number {
  const def = DEFS[m.type];
  return def.fixe ? def.fixe.js[carac] : base(p.reglages.niveau)[def.js[carac] ?? 'lo'];
}

/* ---------- concentration et bénédiction ---------- */

/** Vrai si ce monstre profite d'une Bénédiction encore maintenue. */
export function estBeni(s: Salle, m: Monstre): boolean {
  const b = s.combat?.benis;
  if (!b || !b.ids.includes(m.id)) return false;
  const lanceur = s.combat!.monstres.find((x) => x.id === b.par);
  return !!lanceur && vivant(lanceur) && lanceur.conc === 'Bénédiction';
}
/** Met fin à la concentration d'un monstre et à ce qui en dépendait. Renvoie le nom du sort perdu. */
export function finirConcentration(s: Salle, m: Monstre): string | undefined {
  const sort = m.conc;
  if (!sort) return undefined;
  delete m.conc;
  if (s.combat?.benis?.par === m.id) delete s.combat.benis;
  return sort;
}

/*
 * Les réactions. Chaque ennemi en a une par round, qui lui revient au début de son tour. L'outil ne connaît
 * pas les positions : c'est la table qui dit qu'un PJ vient de sortir de son allonge, et l'ennemi frappe
 * alors avec la première attaque de corps à corps de son script. Un monstre qui n'en a pas (tireur, lanceur
 * de sorts) ne fait pas d'attaque d'opportunité.
 */
type Coup = { nom: string; note: string } & ({ mult: number; type: string } | { bonus: number; degats: [string, string][] });
const A_DISTANCE = /à distance|portée \d+/i;

export function attaqueDeBase(def: DefMonstre, L: number, np: number): Coup | null {
  const B = base(L);
  let coup: Coup | null = null;
  const fictif: Monstre = { id: '', type: '', label: '', pv: 1, pvMax: 1, tour: 0, joue: 0, dernier: null, msg: '', note: '', pos: null };
  for (let n = 0; n < 6 && !coup; n++) {
    const T: CtxTour = {
      n,
      sang: false,
      L,
      np,
      B,
      mem: {},
      allieBlesse: false,
      move() {},
      info() {},
      sign() {},
      cond() {},
      atk(nom, mult, type, note = '') {
        if (!coup && !A_DISTANCE.test(note)) coup = { nom, note, mult, type };
      },
      save() {},
      spawn() {},
      frappe(brut, bonus, degats, note = '') {
        const { nom, sort } = lireNom(brut);
        if (!coup && !sort && !A_DISTANCE.test(note)) coup = { nom, note, bonus, degats };
      },
      jet() {},
      concentrer() {},
      benir() {},
      soigner() {},
    };
    def.tour(T, fictif);
  }
  return coup;
}

/** L'attaque d'opportunité de ce monstre, dés lancés. `null` s'il n'a pas d'attaque de corps à corps. */
export function attaqueOpportunite(p: Partie, s: Salle, m: Monstre): Ligne[] | null {
  const def = DEFS[m.type];
  const coup = attaqueDeBase(def, p.reglages.niveau, p.reglages.n);
  if (!coup) return null;
  const B = base(p.reglages.niveau);
  const b = estBeni(s, m) ? de(4) : 0;
  // On garde ce que l'attaque fait quand elle touche, pas la consigne de cible de son tour normal.
  const effet = /cible/i.test(coup.note) ? '' : coup.note;
  const note = `Contre le PJ qui s'éloigne.${effet ? ` ${effet}` : ''}${b ? ` Bénédiction : +${b} déjà compté.` : ''}`;
  if ('mult' in coup) {
    const d = lancerDegats(B.degats * def.degatsM * coup.mult);
    return [{ k: 'atk', nom: coup.nom, d1: de(20), d2: de(20), bonus: B.atk + b, degats: d.total, critique: d.total + d.extra, type: coup.type, note }];
  }
  const [premier, second] = coup.degats;
  const d = lancer(premier[0]);
  const ligne: Ligne = { k: 'atk', nom: coup.nom, d1: de(20), d2: de(20), bonus: coup.bonus + b, degats: d.total, critique: d.total + d.extra, type: premier[1], note };
  if (second) {
    const e = lancer(second[0]);
    ligne.plus = { degats: e.total, critique: e.total + e.extra, type: second[1] };
  }
  return [ligne];
}

export function jouerTour(p: Partie, s: Salle, m: Monstre): void {
  const def = DEFS[m.type];
  const f = s.combat!;
  const B = base(p.reglages.niveau);
  const out: Ligne[] = [];
  const mem = (m.mem ??= {});
  // Son Bouclier, s'il en avait levé un, tombe au début de son tour.
  if (mem.bouclierActif) mem.bouclierActif = 0;
  // Sa réaction lui revient au début de son tour (une fois par round, même s'il y joue deux fois).
  if (m.joue % (def.tpr ?? 1) === 0) {
    m.reaction = false;
    delete m.reac;
  }
  const allies = f.monstres.filter((x) => x !== m && vivant(x));
  /** Le d4 de Bénédiction, tiré à chaque jet d'attaque. */
  const benediction = () => (estBeni(s, m) ? de(4) : 0);
  const avecBenediction = (note: string, b: number) => (b ? `${note} Bénédiction : +${b} déjà compté.`.trim() : note);
  const T: CtxTour = {
    n: m.tour,
    sang: m.pv <= m.pvMax / 2,
    L: p.reglages.niveau,
    np: p.reglages.n,
    B,
    mem,
    conc: m.conc,
    allieBlesse: allies.some((x) => x.pv <= x.pvMax / 2),
    move: (t) => void out.push({ k: 'move', t }),
    info: (t) => void out.push({ k: 'info', t }),
    sign: (t) => void (t && out.push({ k: 'sign', t })),
    cond: (t) => void out.push({ k: 'if', t }),
    atk(nom, mult, type, note = '') {
      const d = lancerDegats(B.degats * def.degatsM * mult);
      const b = benediction();
      out.push({ k: 'atk', nom, d1: de(20), d2: de(20), bonus: B.atk + b, degats: d.total, critique: d.total + d.extra, type, note: avecBenediction(note, b) });
    },
    save(nom, zone, carac, ddMod, mult, type, echec, moitie) {
      const d = lancerDegats(B.degats * def.degatsM * mult);
      out.push({ k: 'save', nom, zone, carac, dd: B.dd + ddMod, degats: d.total, type, echec, moitie });
    },
    spawn(chassis, n) {
      const type = `${m.type.split('.')[0]}.${chassis}`;
      ajouterMonstres(p, s, type, n, true);
      out.push({ k: 'info', t: `Renforts : ${n} × ${DEFS[type].nom}. Placez leurs pions à côté de lui : ils agiront au prochain round.` });
    },
    frappe(brut, bonus, degats, note = '') {
      const { nom, sort, en } = lireNom(brut);
      const [premier, second] = degats;
      const d = lancer(premier[0]);
      const b = benediction();
      const ligne: Ligne = { k: 'atk', nom, d1: de(20), d2: de(20), bonus: bonus + b, degats: d.total, critique: d.total + d.extra, type: premier[1], note: avecBenediction(note, b), sort, en };
      if (second) {
        const e = lancer(second[0]);
        ligne.plus = { degats: e.total, critique: e.total + e.extra, type: second[1] };
      }
      out.push(ligne);
    },
    jet(brut, zone, carac, dd, des, type, echec, moitie) {
      const { nom, sort, en } = lireNom(brut);
      out.push({ k: 'save', nom, zone, carac, dd, degats: des ? lancer(des).total : 0, type, echec, moitie, sort, en });
    },
    concentrer(nom) {
      const avant = finirConcentration(s, m);
      m.conc = nom;
      T.conc = nom;
      out.push({ k: 'info', t: avant ? `Il lâche ${bilingue(avant)} pour se concentrer sur ${bilingue(nom)}.` : `Il se concentre sur ${bilingue(nom)} : le blesser peut le rompre.` });
    },
    benir() {
      const cibles = [m, ...allies.slice(0, 2)];
      f.benis = { par: m.id, ids: cibles.map((x) => x.id) };
      out.push({ k: 'info', t: `Sort, en action bonus : Bénédiction (Bless) sur ${cibles.map((x) => x.label).join(', ')} : +1d4 à leurs jets d'attaque et de sauvegarde. L'outil l'ajoute tout seul.` });
    },
    soigner(nom, des) {
      const cible = [m, ...allies].filter((x) => x.pv < x.pvMax).sort((a, b) => a.pv / a.pvMax - b.pv / b.pvMax)[0];
      if (!cible) return;
      const n = lancer(des).total;
      cible.pv = Math.min(cible.pvMax, cible.pv + n);
      out.push({ k: 'info', t: `${nom} sur ${cible.label} : il récupère ${n} PV.` });
    },
  };
  def.tour(T, m);
  m.tour++;
  m.joue++;
  m.dernier = out;
  m.msg = '';
}

/** Applique des dégâts. Avec un type, les résistances jouent et la table les découvre. */
/** Rend ce que le monstre a réellement encaissé, l'effet de sa résistance ou de sa faiblesse, et s'il en est mort. */
export function infligerDegats(p: Partie, s: Salle, m: Monstre, montant: number, type: string): { montant: number; effet?: Savoir; tue: boolean } {
  const def = DEFS[m.type];
  let x = montant;
  let txt = '';
  let effet: Savoir | undefined;
  if (type) {
    const connu = (p.connu[m.type] ??= {});
    if (def.imm.includes(type)) {
      x = 0;
      txt = 'Sans effet : cela ne lui fait rien.';
      connu[type] = effet = 'imm';
    } else if (def.res.includes(type)) {
      x = Math.floor(montant / 2);
      txt = `Peu efficace, il résiste : ${x} dégâts seulement.`;
      connu[type] = effet = 'res';
    } else if (def.vul.includes(type)) {
      x = montant * 2;
      txt = `Très efficace, c'est son point faible : ${x} dégâts !`;
      connu[type] = effet = 'vul';
    }
  }
  const avant = m.pv;
  m.pv = Math.max(0, m.pv - x);
  if (!txt) txt = `${x} dégâts encaissés.`;
  if (avant > m.pvMax / 2 && m.pv <= m.pvMax / 2 && m.pv > 0 && def.signe) txt += ` ${def.signe}`;
  if (m.pv === 0) {
    m.mort = true;
    txt += ` ${def.mort}`;
    const perdu = finirConcentration(s, m);
    if (perdu) txt += ` ${perdu} prend fin.`;
  } else if (m.conc && x > 0) {
    // Sauvegarde de Constitution : DD 10, ou la moitié des dégâts si c'est plus.
    const dd = Math.max(10, Math.floor(x / 2));
    const jet = de(20) + modSauvegarde(p, m, 'con') + (estBeni(s, m) ? de(4) : 0);
    if (jet < dd) txt += ` Sa concentration est rompue (${jet} contre DD ${dd}) : ${finirConcentration(s, m)} prend fin.`;
    else txt += ` Il garde sa concentration (${jet} contre DD ${dd}).`;
  }
  m.msg = txt;
  const tue = m.pv === 0;
  verifierFin(p, s);
  return { montant: x, effet, tue };
}

export function verifierFin(p: Partie, s: Salle): void {
  if (s.combat && !s.combat.fini && !s.combat.monstres.some(vivant)) finirCombat(p, s, false);
}

/** Les objets d'un lot, quelle que soit sa forme (les anciennes parties n'en avaient qu'un). */
export const objetsDe = (l: Lot): Objet[] => l.objets ?? (l.objet ? [l.objet] : []);

export function texteLot(l: Lot): string {
  const tout = [`${l.or} po`, ...objetsDe(l).map((o) => `« ${o.n} »`)];
  return tout.length > 1 ? `${tout.slice(0, -1).join(', ')} et ${tout[tout.length - 1]}` : tout[0];
}
export function gagner(p: Partie, s: Salle, l: Lot): void {
  l.pris = true;
  p.or += l.or;
  p.butin.push({ n: `${l.or} po`, t: '', salle: s.nom });
  for (const o of objetsDe(l)) p.butin.push({ n: o.n, t: o.t, salle: s.nom });
}

export function finirCombat(p: Partie, s: Salle, surDecision: boolean): void {
  s.combat!.fini = true;
  s.faite = true;
  let t = surDecision ? 'Combat clos sur décision de la table.' : 'Plus aucun ennemi debout.';
  if (s.butin && !s.butin.pris) {
    s.butin.pris = true;
    gagner(p, s, s.butin);
    t += ` Butin : ${texteLot(s.butin)}.`;
  }
  if (s.genre === 'boss') p.gagne = true;
  p.annonce = t;
}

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

/** Le côté, en cases, de ce qu'un monstre occupe : 1, 2 (grande taille) ou 3 (très grande). Se lit dans sa taille (« 2 × 2 cases »). */
export const empreinte = (type: string): number => Number(/(\d) × \d/.exec(DEFS[type]?.taille ?? '')?.[1] ?? 1);
/** Toutes les cases qu'un pion occupe : `pos` est son coin en haut à gauche. */
export function casesDuPion(m: Pick<Monstre, 'pos' | 'type'>): [number, number][] {
  if (!m.pos) return [];
  const n = empreinte(m.type);
  const out: [number, number][] = [];
  for (let dx = 0; dx < n; dx++) for (let dy = 0; dy < n; dy++) out.push([m.pos[0] + dx, m.pos[1] + dy]);
  return out;
}

const cle = (x: number, y: number) => `${x},${y}`;
/** Les cases qu'on ne traverse pas à pied : le décor, sauf le terrain difficile. */
function murs(s: Salle): Set<string> {
  const out = new Set<string>();
  for (const d of s.decors) if (d.t !== 'difficile') for (const [x, y] of casesDe(d)) out.add(cle(x, y));
  return out;
}
/** Les cases où un pion ne peut pas commencer : décor, escalier, ou déjà un ennemi debout (toutes les cases d'un grand). */
function casesPrises(s: Salle): Set<string> {
  const prises = murs(s);
  for (const z of s.zones) for (const [x, y] of z.escaliers) prises.add(cle(x, y));
  for (const m of s.combat?.monstres ?? []) if (vivant(m)) for (const [x, y] of casesDuPion(m)) prises.add(cle(x, y));
  return prises;
}
const niveauEn = (s: Salle, x: number, y: number): string => zoneEn(s.zones, x, y)?.t ?? '';

/**
 * Où un pion de `n` cases de côté peut commencer (son coin en haut à gauche) : toutes ses cases sont libres, et il
 * peut rejoindre la porte `e` à pied. On ne pose jamais un pion dans un recoin fermé par le décor. Un grand pion
 * tient sur un seul niveau et y reste : il ne prend pas les escaliers étroits d'une estrade.
 */
function departs(s: Salle, n: number, e: [number, number], enSeFaufilant = false): [number, number][] {
  // Un grand qui ne passe nulle part de front se faufile (règle : il tient dans l'espace d'une taille en dessous) :
  // on accepte alors une place dont une case au moins se rejoint à pied depuis la porte.
  const aPied = enSeFaufilant ? new Set(departs(s, 1, e).map(([x, y]) => cle(x, y))) : null;
  const prises = casesPrises(s);
  const fermees = murs(s);
  const bloc = (x: number, y: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let dx = 0; dx < n; dx++) for (let dy = 0; dy < n; dy++) out.push([x + dx, y + dy]);
    return out;
  };
  const dedans = (x: number, y: number) => x >= 0 && y >= 0 && x + n <= s.l && y + n <= s.h;
  /** On peut s'y tenir en passant : rien de dur dessous et, pour un grand, un seul niveau. */
  const passe = (x: number, y: number) => dedans(x, y) && bloc(x, y).every(([a, b]) => !fermees.has(cle(a, b)) && (n === 1 || niveauEn(s, a, b) === niveauEn(s, x, y)));
  const pres = (x: number, y: number) => bloc(x, y).some(([a, b]) => Math.max(Math.abs(a - e[0]), Math.abs(b - e[1])) <= 1);
  const vues = new Set<string>();
  const file: [number, number][] = [];
  for (let x = 0; x < s.l; x++) for (let y = 0; y < s.h; y++) if (passe(x, y) && pres(x, y)) (vues.add(cle(x, y)), file.push([x, y]));
  while (file.length) {
    const [x, y] = file.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [a, b] = [x + dx, y + dy];
      if (vues.has(cle(a, b)) || !passe(a, b)) continue;
      // Un grand pion ne change pas de niveau ; un pion d'une case prend les escaliers, on ne le suit pas marche à marche.
      if (n > 1 && niveauEn(s, a, b) !== niveauEn(s, x, y)) continue;
      vues.add(cle(a, b));
      file.push([a, b]);
    }
  }
  const libre = (x: number, y: number) => dedans(x, y) && bloc(x, y).every(([a, b]) => !prises.has(cle(a, b))) && (n === 1 || bloc(x, y).every(([a, b]) => niveauEn(s, a, b) === niveauEn(s, x, y)));
  const out: [number, number][] = [];
  if (!aPied) for (let x = 0; x < s.l; x++) for (let y = 0; y < s.h; y++) if (libre(x, y) && (vues.has(cle(x, y)) || (n === 1 && niveauEn(s, x, y) === 'haut'))) out.push([x, y]);
  if (aPied) {
    for (let x = 0; x < s.l; x++) for (let y = 0; y < s.h; y++) if (libre(x, y) && bloc(x, y).some(([a, b]) => aPied.has(cle(a, b)))) out.push([x, y]);
    return out;
  }
  if (out.length) return out;
  if (n > 1) {
    const serre = departs(s, n, e, true);
    if (serre.length) return serre;
  }
  // Salle trop encombrée pour lui : n'importe quelle place libre vaut mieux que pas de pion.
  for (let x = 0; x < s.l; x++) for (let y = 0; y < s.h; y++) if (libre(x, y)) out.push([x, y]);
  return out;
}
/** La distance, en cases, entre une porte et le pion le plus proche de ses cases. */
const ecart = (n: number, [x, y]: [number, number], [ox, oy]: [number, number]): number => {
  const dx = Math.max(0, x - ox, ox - (x + n - 1));
  const dy = Math.max(0, y - oy, oy - (y + n - 1));
  return Math.max(dx, dy) + (dx + dy) / 100;
};

/** La place libre la plus proche d'une porte, de plain-pied avec elle si possible : pour ceux qui arrivent de dehors. */
function casePresDe(s: Salle, origine: [number, number], n = 1): [number, number] | null {
  const seuil = niveauEn(s, origine[0], origine[1]);
  let mieux: [number, number] | null = null;
  let score = Infinity;
  for (const c of departs(s, n, origine)) {
    const v = (niveauEn(s, c[0], c[1]) === seuil ? 0 : 100) + ecart(n, c, origine);
    if (v < score) [mieux, score] = [c, v];
  }
  return mieux;
}

/** Une place de départ libre, plutôt loin de la porte par laquelle le groupe entre. Les tireurs prennent les hauteurs. */
function caseLibre(p: Partie, s: Salle, enHauteur: boolean, n = 1): [number, number] | null {
  const porte = p.depuis ? s.portes[p.depuis] : undefined;
  const e: [number, number] = p.depuis && porte ? caseDePorte(s, p.depuis, porte.pos) : s.entree ? caseDePorte(s, s.entree.dir, s.entree.pos) : [0, 0];
  let cases = departs(s, n, e);
  const hautes = enHauteur ? cases.filter(([x, y]) => niveauEn(s, x, y) === 'haut') : [];
  if (hautes.length) cases = hautes;
  else {
    cases.sort((a, b) => ecart(n, b, e) - ecart(n, a, e));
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
      pos: null,
      cr: v.cr,
      xp: v.xp,
    });
    // Sa place se choisit une fois qu'il est dans la liste des autres : deux pions ne partagent pas une case.
    const m = f.monstres[f.monstres.length - 1];
    if (!enRenfort) m.pos = arrivee ? casePresDe(s, arrivee.par, empreinte(type)) : caseLibre(p, s, !!def.distance, empreinte(type));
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

import { DEFS } from '../contenu';
import { base, DIFF, lancerDegats } from './echelle';
import { caseDePorte, zoneEn } from './generation';
import { de } from './hasard';
import type { CtxTour, Ligne, Lot, Monstre, Partie, Salle } from './types';
import { valeurType } from './xp';

/* Le combat : l'outil tient les PV et joue les scripts ; la table peut toujours passer outre. */

export const vivant = (m: Monstre): boolean => !m.mort && !m.parti;

/** Une case de départ libre, plutôt loin de la porte par laquelle le groupe entre. Les tireurs prennent les hauteurs. */
function caseLibre(p: Partie, s: Salle, enHauteur: boolean): [number, number] | null {
  const prises = new Set<string>();
  for (const d of s.decors) if (d.t !== 'difficile') prises.add(`${d.x},${d.y}`);
  for (const z of s.zones) for (const [x, y] of z.escaliers) prises.add(`${x},${y}`);
  for (const m of s.combat?.monstres ?? []) if (m.pos) prises.add(`${m.pos[0]},${m.pos[1]}`);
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

export function lancerCombat(p: Partie, s: Salle, parts: { type: string; n: number }[]): void {
  s.combat = { round: 1, monstres: [], inits: {}, lettres: {}, comptes: {}, seq: 0, fini: false };
  for (const part of parts) ajouterMonstres(p, s, part.type, part.n, false);
}

/** `enRenfort` : arrivés en cours de combat, ils n'agissent qu'au round suivant. */
export function ajouterMonstres(p: Partie, s: Salle, type: string, n: number, enRenfort: boolean): void {
  const f = s.combat!;
  const def = DEFS[type];
  const B = base(p.reglages.niveau);
  if (!(type in f.inits)) {
    f.inits[type] = de(20) + def.init;
    f.lettres[type] = String.fromCharCode(65 + Object.keys(f.lettres).length);
    f.comptes[type] = 0;
  }
  const echelle = def.solo ? def.solo * p.reglages.n * DIFF[p.reglages.difficulte].pv : s.echellePv ?? 1;
  const v = valeurType(p, type, B.pv * def.pvM * echelle);
  for (let i = 0; i < n; i++) {
    const pv = Math.max(1, Math.round(B.pv * def.pvM * echelle * (0.9 + Math.random() * 0.2)));
    f.monstres.push({
      id: `m${f.seq++}`,
      type,
      label: f.lettres[type] + ++f.comptes[type],
      pv,
      pvMax: pv,
      tour: 0,
      joue: enRenfort ? def.tpr ?? 1 : 0,
      dernier: null,
      msg: enRenfort ? 'Vient de surgir : il agira au prochain round.' : '',
      note: '',
      pos: enRenfort ? null : caseLibre(p, s, !!def.distance),
      cr: v.cr,
      xp: v.xp,
    });
  }
}

export function caDe(p: Partie, m: Monstre): number {
  const def = DEFS[m.type];
  return base(p.reglages.niveau).ca + def.caM - (def.caSang && m.pv <= m.pvMax / 2 ? def.caSang : 0);
}

export function jouerTour(p: Partie, s: Salle, m: Monstre): void {
  const def = DEFS[m.type];
  const B = base(p.reglages.niveau);
  const out: Ligne[] = [];
  const T: CtxTour = {
    n: m.tour,
    sang: m.pv <= m.pvMax / 2,
    L: p.reglages.niveau,
    np: p.reglages.n,
    B,
    move: (t) => void out.push({ k: 'move', t }),
    info: (t) => void out.push({ k: 'info', t }),
    sign: (t) => void out.push({ k: 'sign', t }),
    cond: (t) => void out.push({ k: 'if', t }),
    atk(nom, mult, type, note = '') {
      const d = lancerDegats(B.degats * def.degatsM * mult);
      out.push({ k: 'atk', nom, d1: de(20), d2: de(20), bonus: B.atk, degats: d.total, critique: d.total + d.extra, type, note });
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
  };
  def.tour(T, m);
  m.tour++;
  m.joue++;
  m.dernier = out;
  m.msg = '';
}

/** Applique des dégâts. Avec un type, les résistances jouent et la table les découvre. */
export function infligerDegats(p: Partie, s: Salle, m: Monstre, montant: number, type: string): void {
  const def = DEFS[m.type];
  let x = montant;
  let txt = '';
  if (type) {
    const connu = (p.connu[m.type] ??= {});
    if (def.imm.includes(type)) {
      x = 0;
      txt = 'Aucun effet : cela ne lui fait rien.';
      connu[type] = 'imm';
    } else if (def.res.includes(type)) {
      x = Math.floor(montant / 2);
      txt = `Il résiste : ${x} dégâts seulement.`;
      connu[type] = 'res';
    } else if (def.vul.includes(type)) {
      x = montant * 2;
      txt = `Point faible ! ${x} dégâts.`;
      connu[type] = 'vul';
    }
  }
  const avant = m.pv;
  m.pv = Math.max(0, m.pv - x);
  if (!txt) txt = `${x} dégâts encaissés.`;
  if (avant > m.pvMax / 2 && m.pv <= m.pvMax / 2 && m.pv > 0 && def.signe) txt += ` ${def.signe}`;
  if (m.pv === 0) {
    m.mort = true;
    txt += ` ${def.mort}`;
  }
  m.msg = txt;
  verifierFin(p, s);
}

export function verifierFin(p: Partie, s: Salle): void {
  if (s.combat && !s.combat.fini && !s.combat.monstres.some(vivant)) finirCombat(p, s, false);
}

export function texteLot(l: Lot): string {
  return `${l.or} po${l.objet ? ` et « ${l.objet.n} »` : ''}`;
}
export function gagner(p: Partie, s: Salle, l: Lot): void {
  p.or += l.or;
  p.butin.push({ n: `${l.or} po`, t: '', salle: s.nom });
  if (l.objet) p.butin.push({ n: l.objet.n, t: l.objet.t, salle: s.nom });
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

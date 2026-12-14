import { COEUR, DEFS, ENTREE, GABARITS, GABARITS_DURS, GABARITS_FACILES, OBJETS, OBJET_BOSS, PIEGES, SALLES } from '../contenu';
import { DIFF } from './echelle';
import { type Alea, choisir, entier, hacher, melanger, mulberry } from './hasard';
import type { Decor, Dir, Genre, Objet, Partie, Reglages, Salle, TypeDecor } from './types';

/* Le donjon : des salles posées sur une grille de 4 × 3, reliées par des portes. La graine décide de tout. */

export const DIRS: Record<Dir, { dx: number; dy: number; o: Dir; nom: string }> = {
  N: { dx: 0, dy: -1, o: 'S', nom: 'nord' },
  E: { dx: 1, dy: 0, o: 'O', nom: 'est' },
  S: { dx: 0, dy: 1, o: 'N', nom: 'sud' },
  O: { dx: -1, dy: 0, o: 'E', nom: 'ouest' },
};
export const ORDRE_DIRS: Dir[] = ['N', 'E', 'S', 'O'];
export const TAILLES: Record<Reglages['longueur'], number> = { court: 5, moyen: 7, long: 9 };
const GENRES: Record<Reglages['longueur'], Genre[]> = {
  court: ['combat', 'combat', 'rencontre'],
  moyen: ['combat', 'combat', 'combat', 'rencontre', 'piege'],
  long: ['combat', 'combat', 'combat', 'combat', 'rencontre', 'rencontre', 'piege'],
};
const LARGEUR = 4;
const HAUTEUR = 3;

/** La case d'une porte, à l'intérieur de la salle. */
export function caseDePorte(s: Salle, dir: Dir, pos: number): [number, number] {
  return dir === 'N' ? [pos, 0] : dir === 'S' ? [pos, s.h - 1] : dir === 'O' ? [0, pos] : [s.l - 1, pos];
}
const surMur = (dir: Dir) => dir === 'N' || dir === 'S';

export function generer(c: Reglages): Salle[] {
  const r = mulberry(hacher(`${c.graine.toUpperCase()}|${c.longueur}`));
  const N = TAILLES[c.longueur];
  const salles: Salle[] = [];
  const en: Record<string, Salle> = {};
  const ajouter = (x: number, y: number): Salle => {
    const s: Salle = { id: salles.length, x, y, portes: {}, profondeur: 0, genre: 'combat', nom: '', texte: '', butin: null, cache: null, l: 0, h: 0, decors: [], exploree: false, faite: false };
    salles.push(s);
    en[`${x},${y}`] = s;
    return s;
  };
  const relier = (a: Salle, b: Salle, dir: Dir) => {
    a.portes[dir] = { vers: b.id, pos: 0, verrou: false };
    b.portes[DIRS[dir].o] = { vers: a.id, pos: 0, verrou: false };
  };

  // Le tracé : on part du bas et on pousse des salles au hasard, puis une ou deux boucles.
  ajouter(entier(r, 0, LARGEUR - 1), HAUTEUR - 1);
  for (let garde = 0; salles.length < N && garde < 500; garde++) {
    const a = choisir(r, salles);
    for (const k of melanger(r, ORDRE_DIRS)) {
      const x = a.x + DIRS[k].dx;
      const y = a.y + DIRS[k].dy;
      if (x < 0 || y < 0 || x >= LARGEUR || y >= HAUTEUR || en[`${x},${y}`]) continue;
      relier(a, ajouter(x, y), k);
      break;
    }
  }
  let boucles = 0;
  for (const a of salles) {
    for (const k of ['E', 'S'] as Dir[]) {
      const b = en[`${a.x + DIRS[k].dx},${a.y + DIRS[k].dy}`];
      if (b && !a.portes[k] && boucles < 2 && r() < 0.3) {
        relier(a, b, k);
        boucles++;
      }
    }
  }

  // Profondeur depuis l'entrée ; le boss est la salle la plus lointaine.
  const vues = new Set([0]);
  const file = [salles[0]];
  while (file.length) {
    const s = file.shift()!;
    for (const p of Object.values(s.portes)) {
      if (!vues.has(p.vers)) {
        vues.add(p.vers);
        salles[p.vers].profondeur = s.profondeur + 1;
        file.push(salles[p.vers]);
      }
    }
  }
  const nbPortes = (s: Salle) => Object.keys(s.portes).length;
  const boss = salles.slice(1).sort((a, b) => b.profondeur - a.profondeur || nbPortes(a) - nbPortes(b))[0];
  const autres = salles.filter((s) => s.id !== 0 && s !== boss).sort((a, b) => a.profondeur - b.profondeur);

  // Le contenu. La première salle après l'entrée est toujours un combat.
  const genres: Genre[] = ['combat', ...melanger(r, GENRES[c.longueur].slice(1))];
  const idents = melanger(r, SALLES);
  const objets = melanger(r, OBJETS);
  const faciles = melanger(r, GABARITS_FACILES);
  const durs = melanger(r, GABARITS_DURS);
  const pieges = melanger(r, Object.keys(PIEGES));
  const rencontres: ('odran' | 'peseur')[] = ['odran', 'peseur'];
  let iObjet = 0;
  let iRencontre = 0;
  const or = (m: number) => Math.round(((15 + entier(r, 2, 20)) * c.niveau * m) / 5) * 5;
  const objet = (): Objet => objets[iObjet++ % objets.length];

  salles[0].genre = 'entree';
  salles[0].nom = ENTREE.n;
  salles[0].texte = ENTREE.t;
  boss.genre = 'boss';
  boss.nom = COEUR.n;
  boss.texte = COEUR.t;
  boss.butin = { or: or(3), objet: OBJET_BOSS };
  autres.forEach((s, i) => {
    const ident = idents[i % idents.length];
    s.genre = genres[i];
    s.nom = ident.n;
    s.texte = ident.t;
    s.decorFavori = ident.f;
    if (s.genre === 'combat') {
      s.gabarit = (s.profondeur <= 1 ? faciles.shift() ?? durs.shift() : durs.shift()) ?? 'equipe';
      s.butin = r() < 0.6 ? { or: or(1), objet: r() < 0.5 ? objet() : null } : null;
    }
    if (s.genre === 'rencontre') s.rencontre = { id: rencontres[iRencontre++ % 2], etape: 'debut' };
    if (s.genre === 'piege') s.piege = { id: pieges[0], etape: 'question' };
    s.cache = r() < 0.6 ? { dd: choisir(r, [10, 13, 16]), or: or(0.6), objet: r() < 0.45 ? objet() : null } : null;
  });

  // Les dimensions, les portes, les verrous, le décor.
  let verrous = 0;
  for (const s of salles) {
    if (s.genre === 'boss') {
      s.l = 10;
      s.h = 9;
    } else {
      s.l = entier(r, 6, 10);
      s.h = entier(r, 5, 8);
    }
  }
  for (const s of salles) {
    for (const k of Object.keys(s.portes) as Dir[]) {
      const p = s.portes[k]!;
      p.pos = surMur(k) ? entier(r, 1, s.l - 2) : entier(r, 1, s.h - 2);
      const t = salles[p.vers];
      if (s.id < t.id && s.id !== 0 && verrous < 2 && r() < 0.22) {
        p.verrou = true;
        t.portes[DIRS[k].o]!.verrou = true;
        verrous++;
      }
    }
    if (s.id === 0) {
      const libre = (['S', 'O', 'E', 'N'] as Dir[]).find((k) => !s.portes[k]) ?? 'S';
      s.entree = { dir: libre, pos: surMur(libre) ? entier(r, 1, s.l - 2) : entier(r, 1, s.h - 2) };
    }
  }
  for (const s of salles) s.decors = decorer(r, s);
  return salles;
}

function decorer(r: Alea, s: Salle): Decor[] {
  const pris = new Set<string>();
  const out: Decor[] = [];
  const portes = (Object.keys(s.portes) as Dir[]).map((k) => caseDePorte(s, k, s.portes[k]!.pos));
  if (s.entree) portes.push(caseDePorte(s, s.entree.dir, s.entree.pos));
  const libre = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < s.l && y < s.h && !pris.has(`${x},${y}`) && !portes.some(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) <= 1);
  const poser = (t: TypeDecor, x: number, y: number) => {
    pris.add(`${x},${y}`);
    out.push({ t, x, y });
  };
  const amas = (t: TypeDecor, n: number) => {
    let x = entier(r, 1, s.l - 2);
    let y = entier(r, 1, s.h - 2);
    for (let essais = 0; n > 0 && essais < 40; essais++) {
      if (libre(x, y)) {
        poser(t, x, y);
        n--;
      }
      const k = choisir(r, ORDRE_DIRS);
      x = Math.min(s.l - 1, Math.max(0, x + DIRS[k].dx));
      y = Math.min(s.h - 1, Math.max(0, y + DIRS[k].dy));
    }
  };
  const semis = (t: TypeDecor, n: number) => {
    for (let essais = 0; n > 0 && essais < 40; essais++) {
      const x = entier(r, 1, s.l - 2);
      const y = entier(r, 1, s.h - 2);
      if (libre(x, y)) {
        poser(t, x, y);
        n--;
      }
    }
  };
  const tous: TypeDecor[] = ['pilier', 'eboulis', 'bassin', 'wagon'];
  let types: TypeDecor[] = [s.decorFavori ?? choisir(r, tous)];
  const second = choisir(r, tous);
  if (second !== types[0]) types.push(second);
  if (s.genre === 'boss') types = ['bassin', 'pilier', 'bassin'];
  for (const t of types) {
    if (t === 'pilier') semis(t, entier(r, 2, 4));
    else if (t === 'wagon') semis(t, entier(r, 1, 2));
    else amas(t, entier(r, 3, 6));
  }
  return out;
}

/** Combien de monstres de chaque type pour cette salle et ce groupe. Fixe aussi l'échelle de PV de la salle. */
export function composer(p: Partie, s: Salle): { type: string; n: number }[] {
  const c = p.reglages;
  const budget = c.n * DIFF[c.difficulte].budget * Math.min(1.25, 0.85 + 0.1 * s.profondeur) * (c.niveau <= 2 ? 0.75 : 1) * (1 + Math.max(0, c.niveau - 5) * 0.07);
  const parts = GABARITS[s.gabarit ?? 'equipe'].map(([type, part]) => ({ type, n: Math.max(1, Math.round((budget * part) / DEFS[type].poids)) }));
  const total = () => parts.reduce((a, x) => a + x.n, 0);
  // Pas plus de 9 pions : au-delà, on garde moins de monstres mais plus solides.
  while (total() > 9) {
    parts.sort((a, b) => b.n - a.n);
    parts[0].n--;
  }
  const poids = parts.reduce((a, x) => a + x.n * DEFS[x.type].poids, 0);
  s.echellePv = budget / poids > 1.1 ? Math.min(2, budget / poids) : 1;
  return parts;
}

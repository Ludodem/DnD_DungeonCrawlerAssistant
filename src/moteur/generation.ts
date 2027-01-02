import { DEFS, GABARITS, GABARITS_DURS, GABARITS_FACILES, INDICES_PASSAGE, THEMES, themeDe } from '../contenu';
import { casesDe, gabaritDe, peutAller } from './decor';
import { base, budgetXp, DIFF, PALIER } from './echelle';
import { valeurType } from './xp';
import { type Alea, choisir, entier, hacher, melanger, mulberry } from './hasard';
import type { Decor, Dir, Effet, Genre, Partie, Place, Porte, Reglages, Salle, Theme, TypeDecor, TypeSalle, Zone } from './types';

/*
 * Le donjon : des niveaux empilés, chacun fait de quelques salles reliées par des portes ; un escalier mène d'un
 * niveau au suivant. La forme (tour étroite, forteresse large, galeries qui descendent) vient du thème, et la
 * graine décide de tout le reste.
 */

export const DIRS: Record<Dir, { dx: number; dy: number; o: Dir; nom: string }> = {
  N: { dx: 0, dy: -1, o: 'S', nom: 'nord' },
  E: { dx: 1, dy: 0, o: 'O', nom: 'est' },
  S: { dx: 0, dy: 1, o: 'N', nom: 'sud' },
  O: { dx: -1, dy: 0, o: 'E', nom: 'ouest' },
  H: { dx: 0, dy: 0, o: 'B', nom: 'haut' },
  B: { dx: 0, dy: 0, o: 'H', nom: 'bas' },
};
/** Les quatre murs. */
export const ORDRE_DIRS: Dir[] = ['N', 'E', 'S', 'O'];
/** Toutes les sorties possibles d'une salle : les portes des quatre murs, puis les escaliers. */
export const SORTIES: Dir[] = ['N', 'E', 'S', 'O', 'H', 'B'];
export const estEscalier = (dir: Dir): boolean => dir === 'H' || dir === 'B';
/** « la porte nord », « l'escalier qui monte ». */
export const nomSortie = (dir: Dir): string => (dir === 'H' ? "l'escalier qui monte" : dir === 'B' ? "l'escalier qui descend" : `la porte ${DIRS[dir].nom}`);
/** Le nom d'un niveau : selon qu'on monte ou qu'on descend dans ce donjon, ou selon les noms que le thème lui donne. */
export function nomEtage(p: Pick<Partie, 'reglages' | 'salles'>, e: number): string {
  const F = THEMES[p.reglages.theme].forme;
  const dernier = Math.max(...p.salles.map((s) => s.etage ?? 0));
  if (F.niveaux) return F.niveaux[e === 0 ? 0 : e >= dernier ? 2 : 1];
  if (F.sens === 'H') return e === 0 ? 'Rez-de-chaussée' : e === 1 ? '1er étage' : `${e}e étage`;
  return e === 0 ? "Niveau de l'entrée" : e === 1 ? '1er sous-sol' : `${e}e sous-sol`;
}
/** Le nombre de salles, entrée et cœur compris. */
export const TAILLES: Record<Reglages['longueur'], number> = { court: 5, moyen: 8, long: 11, expedition: 14 };
/** Une expédition dans un donjon étalé ajoute des salles de passage à son premier niveau : autant que le thème en décrit, sept au plus. */
const nbVides = (theme: Theme, longueur: Reglages['longueur']): number => (theme.forme.etale && longueur === 'expedition' ? Math.min(7, theme.vides?.length ?? 0) : 0);
/** Le nombre de salles d'un donjon, salles de passage comprises. */
export const nbSalles = (theme: Theme, longueur: Reglages['longueur']): number => TAILLES[longueur] + nbVides(theme, longueur);
/** Ce qu'on trouve entre l'entrée et le cœur. Une salle calme ne coûte rien et rapporte quelque chose à qui s'y arrête. */
const GENRES: Record<Reglages['longueur'], Genre[]> = {
  court: ['combat', 'combat', 'rencontre'],
  moyen: ['combat', 'combat', 'combat', 'rencontre', 'piege', 'calme'],
  long: ['combat', 'combat', 'combat', 'combat', 'rencontre', 'rencontre', 'piege', 'calme', 'calme'],
  expedition: ['combat', 'combat', 'combat', 'combat', 'combat', 'rencontre', 'rencontre', 'piege', 'piege', 'calme', 'calme', 'calme'],
};

/**
 * Les plans de salle et leur relief : 0 pour une salle nue ou simplement meublée, 3 pour une salle
 * très construite. C'est le relief qu'on dose à l'échelle du donjon.
 */
export const PLANS: Record<string, number> = { vide: 0, meuble: 0, piliers: 1, encombre: 1, estrade: 2, fosse: 2, bassins: 2, faille: 3, bastion: 3 };

/** Le dosage : une majorité de salles simples, une ou deux salles marquantes. La première salle est toujours simple. */
function doser(r: Alea, longueur: Reglages['longueur']): number[] {
  const jeu =
    longueur === 'court' ? [0, 1, 2] : longueur === 'moyen' ? (r() < 0.4 ? [0, 0, 1, 1, 3] : [0, 0, 1, 1, 2]) : longueur === 'long' ? [0, 0, 0, 1, 1, 2, 3] : [0, 0, 0, 1, 1, 1, 2, 2, 3];
  return [jeu[0], ...melanger(r, jeu.slice(1))];
}

/** La case d'une porte, à l'intérieur de la salle. */
export function caseDePorte(s: Pick<Salle, 'l' | 'h'>, dir: Dir, pos: number): [number, number] {
  // Un escalier occupe un angle de la salle : `pos` dit lequel.
  if (estEscalier(dir)) return [pos % 2 ? s.l - 1 : 0, pos >= 2 ? s.h - 1 : 0];
  return dir === 'N' ? [pos, 0] : dir === 'S' ? [pos, s.h - 1] : dir === 'O' ? [0, pos] : [s.l - 1, pos];
}
const surMur = (dir: Dir) => dir === 'N' || dir === 'S';
export function casesDesPortes(s: Salle): [number, number][] {
  const cases = (Object.keys(s.portes) as Dir[]).map((k) => caseDePorte(s, k, s.portes[k]!.pos));
  if (s.entree) cases.push(caseDePorte(s, s.entree.dir, s.entree.pos));
  return cases;
}

/** Le nombre de portes à franchir depuis une salle, sans quitter son niveau. */
function distances(depart: Salle, salles: Salle[], etage: number): Map<number, number> {
  const d = new Map([[depart.id, 0]]);
  const file = [depart];
  while (file.length) {
    const s = file.shift()!;
    for (const p of Object.values(s.portes)) {
      const t = salles[p.vers];
      if (t.etage !== etage || d.has(t.id)) continue;
      d.set(t.id, d.get(s.id)! + 1);
      file.push(t);
    }
  }
  return d;
}

export function generer(c: Reglages): Salle[] {
  const theme = THEMES[c.theme] ?? THEMES.saline;
  const r = mulberry(hacher(`${theme.id}|${c.graine.toUpperCase()}|${c.longueur}`));
  // Le donjon proprement dit, puis les salles de passage qui étalent son premier niveau.
  const N = TAILLES[c.longueur];
  const vides = nbVides(theme, c.longueur);
  const salles: Salle[] = [];
  const en: Record<string, Salle> = {};
  const F = theme.forme;
  /** La scène du seuil, s'il y en a une : elle impose une entrée à une seule issue. */
  const duSeuil = Object.keys(theme.scenes).find((id) => theme.scenes[id].lieu === 'seuil');
  const vestibule = Boolean(duSeuil);
  const ajouter = (x: number, y: number, etage: number): Salle => {
    const s: Salle = { id: salles.length, x, y, etage, portes: {}, profondeur: 0, genre: 'combat', nom: '', texte: '', butin: null, cache: null, l: 0, h: 0, plan: 'vide', relief: 0, decors: [], zones: [], noms: { ...theme.noms }, exploree: false, faite: false, ordre: 0 };
    salles.push(s);
    en[`${etage}:${x},${y}`] = s;
    return s;
  };
  const relier = (a: Salle, b: Salle, dir: Dir) => {
    a.portes[dir] = { vers: b.id, pos: 0, verrou: false };
    b.portes[DIRS[dir].o] = { vers: a.id, pos: 0, verrou: false };
  };

  // Les niveaux : combien, et combien de salles chacun. Un peu d'irrégularité, pour que deux donjons ne se ressemblent pas.
  const E = Math.min(F.max, Math.max(2, Math.round(N / F.parEtage)));
  const tailles = Array.from({ length: E }, (_, e) => Math.floor(N / E) + (e < N % E ? 1 : 0));
  const plafond = Math.min(F.l * F.h, F.parEtage + 1);
  /** Un donjon étalé : un premier niveau large, en étoile autour d'un carrefour, et un dernier niveau effilé. */
  const etale = !!F.etale && F.l >= 3 && F.h >= 2;
  if (etale) {
    const dernier = E >= 3 ? 3 : Math.max(2, Math.round(N * 0.36));
    const premier = E >= 3 ? Math.ceil(N / 2) : N - dernier;
    const milieu = E - 2;
    for (let e = 0; e < E; e++) tailles[e] = e === 0 ? premier : e === E - 1 ? dernier : Math.floor((N - premier - dernier) / milieu) + (e - 1 < (N - premier - dernier) % milieu ? 1 : 0);
    // Parfois une salle de moins au premier niveau, au profit du suivant.
    if (E >= 3 && r() < 0.35) {
      tailles[0]--;
      tailles[1]++;
    }
    tailles[0] += vides;
  } else {
    for (let i = 0; i < E; i++) {
      const a = entier(r, 0, E - 1);
      const b = entier(r, 0, E - 1);
      if (a !== b && tailles[a] > 2 && tailles[b] < plafond && r() < 0.5) {
        tailles[a]--;
        tailles[b]++;
      }
    }
  }

  // Le tracé, niveau par niveau : on pousse des salles au hasard depuis l'arrivée, on ajoute une boucle ou deux,
  // puis on place l'escalier loin de l'arrivée. Il débouche à la même place au niveau suivant.
  // Étalé : l'entrée n'est jamais dans un angle, pour que le carrefour qui la suit ait de la place de chaque côté.
  // Sur une grande grille, l'entrée est vers le milieu, et parfois une rangée plus haut : des branches passent derrière elle.
  const milieu = Math.floor((F.l - 1) / 2);
  let depart: [number, number] = etale
    ? [Math.min(F.l - 2, Math.max(1, milieu + entier(r, -1, 1))), F.h - 1 - (F.h >= 5 ? entier(r, 0, 1) : 0)]
    : [entier(r, 0, F.l - 1), F.h - 1];
  let escalier: Salle | null = null;
  for (let e = 0; e < E; e++) {
    const niveau = [ajouter(depart[0], depart[1], e)];
    if (escalier) relier(escalier, niveau[0], F.sens);
    const etoile = etale && e === 0;
    const effile = etale && e === E - 1 && e > 0;
    // En étoile : l'entrée donne sur un carrefour, et tout le reste pousse autour de lui.
    let carrefour: Salle | null = null;
    if (etoile && tailles[e] > 1) {
      carrefour = ajouter(depart[0], depart[1] - 1, e);
      relier(niveau[0], carrefour, 'N');
      niveau.push(carrefour);
    }
    const libre = (x: number, y: number) => x >= 0 && y >= 0 && x < F.l && y < F.h && !en[`${e}:${x},${y}`];
    const aDeLaPlace = (a: Salle) => ORDRE_DIRS.some((k) => libre(a.x + DIRS[k].dx, a.y + DIRS[k].dy));
    /** Combien de salles touchent déjà cette case. Une seule : la case prolonge une branche sans se coller à une autre. */
    const contacts = (x: number, y: number) => ORDRE_DIRS.filter((k) => en[`${e}:${x + DIRS[k].dx},${y + DIRS[k].dy}`]).length;
    if (carrefour) {
      // Les branches partent du carrefour, chacune de sa longueur : une courte, une longue, une qui se divise.
      const sens = melanger(r, ['O', 'E', 'N'] as Dir[]).filter((k) => libre(carrefour!.x + DIRS[k].dx, carrefour!.y + DIRS[k].dy));
      const aPlacer = tailles[e] - niveau.length;
      const nb = Math.min(sens.length, aPlacer);
      const poids = Array.from({ length: nb }, () => 0.15 + r() * r());
      const total = poids.reduce((a, b) => a + b, 0);
      const longueurs = poids.map((w) => 1 + Math.floor(((aPlacer - nb) * w) / total));
      for (let reste = aPlacer - longueurs.reduce((a, b) => a + b, 0), k = 0; reste > 0; reste--, k++) longueurs[k % nb]++;
      const branches = sens.slice(0, nb).map((k) => {
        const b = ajouter(carrefour!.x + DIRS[k].dx, carrefour!.y + DIRS[k].dy, e);
        relier(carrefour!, b, k);
        niveau.push(b);
        return [b];
      });
      branches.forEach((branche, n) => {
        for (let garde = 0; branche.length < longueurs[n] && garde < 80; garde++) {
          // Le plus souvent on prolonge le bout de la branche ; parfois elle se divise plus haut.
          const bout = branche[branche.length - 1];
          const parents = r() < 0.72 ? [bout, ...melanger(r, branche)] : melanger(r, branche);
          pose: for (const a of parents) {
            for (const k of melanger(r, ORDRE_DIRS)) {
              const x = a.x + DIRS[k].dx;
              const y = a.y + DIRS[k].dy;
              if (!libre(x, y) || contacts(x, y) !== 1) continue;
              const b = ajouter(x, y, e);
              relier(a, b, k);
              niveau.push(b);
              branche.push(b);
              break pose;
            }
          }
        }
      });
    }
    for (let garde = 0; niveau.length < tailles[e] && garde < 500; garde++) {
      let a: Salle;
      // Une branche s'est trouvée à l'étroit : ses salles restantes vont où il y a de la place, loin de l'entrée.
      if (carrefour) a = choisir(r, niveau.length > 2 ? niveau.slice(2) : niveau.slice(1));
      else if (effile && aDeLaPlace(niveau[niveau.length - 1])) {
        // Effilé : une enfilade. On prolonge toujours la dernière salle posée, et le cœur sera au bout.
        a = niveau[niveau.length - 1];
      }
      // Avec une salle du seuil, l'entrée n'a qu'une issue : tout le reste pousse au-delà.
      else a = choisir(r, vestibule && e === 0 && niveau.length > 1 ? niveau.slice(1) : niveau);
      for (const k of melanger(r, ORDRE_DIRS)) {
        const x = a.x + DIRS[k].dx;
        const y = a.y + DIRS[k].dy;
        if (x < 0 || y < 0 || x >= F.l || y >= F.h || en[`${e}:${x},${y}`]) continue;
        const b = ajouter(x, y, e);
        relier(a, b, k);
        niveau.push(b);
        break;
      }
    }
    let boucles = 0;
    const maxBoucles = etoile || effile ? 1 : niveau.length >= 5 ? 2 : 1;
    for (const a of niveau) {
      for (const k of ['E', 'S'] as Dir[]) {
        const b = en[`${e}:${a.x + DIRS[k].dx},${a.y + DIRS[k].dy}`];
        if (b && !a.portes[k] && boucles < maxBoucles && !((vestibule || etoile) && (a.id === 0 || b.id === 0)) && !effile && r() < 0.5) {
          relier(a, b, k);
          boucles++;
        }
      }
    }
    if (e === E - 1) break;
    const loin = distances(niveau[0], salles, e);
    const max = Math.max(...niveau.map((x) => loin.get(x.id) ?? 0));
    const auBout = (x: Salle) => Object.keys(x.portes).filter((k) => !estEscalier(k as Dir)).length === 1;
    // En étoile : au bout d'une branche, pas forcément la plus longue, mais jamais à deux pas de l'entrée.
    const bouts = etoile ? niveau.filter((x) => x !== niveau[0] && auBout(x) && (loin.get(x.id) ?? 0) >= Math.min(3, max)) : [];
    const candidates = bouts.length ? bouts : niveau.filter((x) => (loin.get(x.id) ?? 0) >= Math.max(1, max - 1));
    escalier = choisir(r, candidates.length ? candidates : niveau);
    depart = [escalier.x, escalier.y];
  }
  // Sur les niveaux larges, parfois un second escalier, là où deux salles se superposent : un autre chemin.
  if (F.l * F.h >= 6) {
    // Jamais vers un dernier niveau effilé : on n'y arrive que par le bout de l'enfilade.
    // Depuis une étoile, le second escalier est lui aussi au bout d'une branche : pas de raccourci à deux pas de l'entrée.
    const loin0 = etale ? distances(salles[0], salles, 0) : null;
    const auBoutDuNiveau = (a: Salle) => Object.keys(a.portes).filter((k) => !estEscalier(k as Dir)).length === 1;
    for (let e = 0; e < E - (etale ? 2 : 1); e++) {
      const paires = salles
        .filter((a) => a.etage === e && !a.portes[F.sens] && !(vestibule && a.id === 0))
        .filter((a) => !(loin0 && e === 0) || (a.id !== 0 && auBoutDuNiveau(a) && (loin0.get(a.id) ?? 0) >= 3))
        .map((a) => [a, en[`${e + 1}:${a.x},${a.y}`]] as const)
        .filter(([, b]) => b && !b.portes[DIRS[F.sens].o]);
      if (paires.length && r() < 0.4) {
        const [a, b] = choisir(r, paires);
        relier(a, b, F.sens);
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
  // Le cœur est au dernier niveau, dans sa salle la plus lointaine : tout en haut de la tour, tout au fond de la mine.
  const boss = salles
    .filter((s) => s.id !== 0 && s.etage === E - 1)
    .sort((a, b) => b.profondeur - a.profondeur || nbPortes(a) - nbPortes(b))[0];
  const autres = salles.filter((s) => s.id !== 0 && s !== boss).sort((a, b) => a.profondeur - b.profondeur);

  // Le contenu. La première salle après l'entrée est toujours un combat, dans une salle simple.
  // La première salle après l'entrée est un combat direct ; ou la salle du seuil, si l'on se bat dès l'entrée.
  const genres: Genre[] = [vestibule ? 'calme' : 'combat', ...melanger(r, [...GENRES[c.longueur].slice(1), ...Array.from({ length: vides }, (): Genre => 'vide')])];
  const reliefs = doser(r, c.longueur);
  const typesLibres = melanger(r, theme.salles);
  const faciles = melanger(r, GABARITS_FACILES);
  const durs = melanger(r, GABARITS_DURS);
  const pieges = melanger(r, Object.keys(theme.pieges));
  let iPiege = 0;
  const rencontres: ('rescape' | 'gardien')[] = ['rescape', 'gardien'];
  let iRencontre = 0;
  autres.forEach((s, i) => (s.genre = genres[i] ?? 'combat'));
  if (vides) {
    // Les salles de passage sont au premier niveau, et de préférence sur le chemin : au bout d'une branche, on trouve quelque chose.
    const echanger = (a: Salle, b: Salle) => ([a.genre, b.genre] = [b.genre, a.genre]);
    const enHaut = (s: Salle) => (s.etage ?? 0) === 0;
    const auBout = (s: Salle) => Object.keys(s.portes).length === 1;
    const libres = autres.slice(1);
    for (const s of libres.filter((x) => x.genre === 'vide' && !enHaut(x))) {
      const autre = melanger(r, libres.filter((x) => enHaut(x) && x.genre !== 'vide'))[0];
      if (autre) echanger(s, autre);
    }
    // Le contenu ne se tasse pas au fond : un seul combat dans l'enfilade avant le cœur, et deux au moins au premier niveau.
    const auFond = (s: Salle) => (s.etage ?? 0) === E - 1;
    const paisible = (s: Salle) => s.genre === 'rencontre' || s.genre === 'piege' || s.genre === 'calme';
    for (const s of libres.filter((x) => auFond(x) && x.genre === 'combat').slice(1)) {
      const autre = melanger(r, libres.filter((x) => enHaut(x) && paisible(x)))[0];
      if (autre) echanger(s, autre);
    }
    for (let garde = 0; libres.filter((x) => enHaut(x) && x.genre === 'combat').length < 2 && garde < 4; garde++) {
      const source = melanger(r, libres.filter((x) => !enHaut(x) && !auFond(x) && x.genre === 'combat'))[0];
      const cible = melanger(r, libres.filter((x) => enHaut(x) && paisible(x)))[0];
      if (!source || !cible) break;
      echanger(source, cible);
    }
    // Où mettre les salles de passage du premier niveau ? On cherche le rangement qui gêne le moins : d'abord pas
    // trois à la file, ensuite pas au bout d'une branche (on y trouve quelque chose), enfin pas à l'escalier.
    const voisines = (s: Salle) => ORDRE_DIRS.filter((k) => s.portes[k]).map((k) => salles[s.portes[k]!.vers]);
    const duNiveau = libres.filter(enHaut);
    const gene = () =>
      duNiveau.reduce((n, b) => {
        if (b.genre !== 'vide') return n;
        return n + (voisines(b).filter((x) => x.genre === 'vide').length >= 2 ? 10 : 0) + (auBout(b) ? 2 : 0) + (b.portes[F.sens] ? 1 : 0);
      }, 0);
    for (let garde = 0; garde < 30; garde++) {
      const avant = gene();
      if (!avant) break;
      let mieux: [Salle, Salle] | null = null;
      let gain = 0;
      for (const a of melanger(r, duNiveau.filter((x) => x.genre === 'vide'))) {
        for (const b of melanger(r, duNiveau.filter((x) => x.genre !== 'vide'))) {
          echanger(a, b);
          const g = avant - gene();
          echanger(a, b);
          if (g > gain) [mieux, gain] = [[a, b], g];
        }
      }
      if (!mieux) break;
      echanger(mieux[0], mieux[1]);
    }
    // L'escalier du premier niveau : s'il reste dans une salle nue et qu'il y a un piège à cet étage, c'est lui qui le garde.
    const descente = duNiveau.find((x) => x.genre === 'vide' && x.portes[F.sens]);
    const piege = descente && melanger(r, duNiveau.filter((x) => x.genre === 'piege'))[0];
    if (descente && piege) {
      const avant = gene();
      echanger(descente, piege);
      if (gene() > avant + 2) echanger(descente, piege);
    }
  }
  /** Les salles qui prennent un type du thème ; les salles calmes et les salles de passage ont leur propre nom. */
  const typees = autres.filter((s) => s.genre !== 'calme' && s.genre !== 'vide');
  // Moins de salles à habiller que prévu par le dosage : on renonce aux plus simples, pas aux salles marquantes.
  while (reliefs.length > typees.length && reliefs.length > 1) {
    const moindre = Math.min(...reliefs.slice(1));
    reliefs.splice(reliefs.lastIndexOf(moindre) || 1, 1);
  }
  // Un plan travaillé ne sert que là où l'on se bat : les salles de combat prennent les reliefs les plus forts,
  // les pièges et les rencontres ce qui reste. La première salle garde son plan simple.
  {
    const rangs = typees.map((_, i) => i).slice(1);
    const combats = melanger(r, rangs.filter((i) => typees[i].genre === 'combat'));
    const paisibles = melanger(r, rangs.filter((i) => typees[i].genre !== 'combat'));
    const forts = rangs.map((i) => reliefs[i] ?? 0).sort((a, b) => b - a);
    [...combats, ...paisibles].forEach((i, k) => (reliefs[i] = forts[k]));
  }
  const simple = (t: TypeSalle) => t.plans.some((pl) => PLANS[pl] <= 1);
  /**
   * À quel point une salle de cette sorte serait déplacée ici, de 0 à 1 : des écuries n'ont rien à faire en haut
   * d'une forteresse, ni un observatoire au rez-de-chaussée d'une tour.
   */
  const horsDePlace = (ou: Place | undefined, s: Salle): number => {
    const pos = E > 1 ? (s.etage ?? 0) / (E - 1) : 0;
    return ou === 'seuil' ? pos : ou === 'fond' ? 1 - pos : 0.25;
  };
  /**
   * Un type de salle encore libre dont un plan colle au relief voulu, au hasard parmi les meilleurs.
   * Pour une salle construite, on ne prend un type qui sait aussi être simple que s'il en reste assez
   * pour les salles simples.
   */
  const prendreType = (relief: number, simplesAVenir: number, salle: Salle): TypeSalle => {
    // Plus de salles que de types : on repart d'un jeu neuf plutôt que de répéter toujours le même.
    if (!typesLibres.length) typesLibres.push(...melanger(r, theme.salles));
    const reserve = typesLibres.filter(simple).length;
    let meilleur = 0;
    let ecart = 9;
    typesLibres.forEach((t, i) => {
      const rare = relief >= 2 && simple(t) && reserve - 1 < simplesAVenir ? 0.5 : 0;
      const e = Math.min(...t.plans.map((pl) => Math.abs(PLANS[pl] - relief))) + rare + 0.6 * horsDePlace(t.ou, salle);
      if (e < ecart) [ecart, meilleur] = [e, i];
    });
    return typesLibres.splice(meilleur, 1)[0] ?? theme.salles[0];
  };
  const projets = new Map<number, { plans: string[]; haut: string; bas: string; relief: number }>();

  salles[0].genre = 'entree';
  salles[0].nom = theme.entree.n;
  salles[0].texte = `${theme.entree.t} ${choisir(r, theme.ambiances)}`;
  projets.set(0, { plans: r() < 0.5 ? ['meuble', 'vide'] : ['vide'], haut: theme.haut, bas: theme.bas, relief: 0 });
  boss.genre = 'boss';
  boss.nom = theme.coeur.n;
  boss.texte = theme.coeur.t;
  projets.set(boss.id, { plans: [theme.coeur.plan, 'piliers', 'vide'], haut: theme.haut, bas: theme.bas, relief: 3 });
  // On attribue les types de salle en commençant par les salles les plus construites, les plus exigeantes.
  const types = new Map<number, TypeSalle>();
  const simplesAVenir = typees.filter((_, i) => (reliefs[i] ?? 0) <= 1).length;
  for (const i of typees.map((_, i) => i).sort((a, b) => (reliefs[b] ?? 0) - (reliefs[a] ?? 0))) types.set(i, prendreType(reliefs[i] ?? 0, simplesAVenir, typees[i]));
  // Puis on échange les types deux à deux tant que cela range mieux les salles à leur niveau, sans abîmer le relief.
  const cout = (t: TypeSalle, i: number) => 3 * Math.min(...t.plans.map((pl) => Math.abs(PLANS[pl] - (reliefs[i] ?? 0)))) + 2 * horsDePlace(t.ou, typees[i]);
  for (let passe = 0, mieux = true; mieux && passe < 20; passe++) {
    mieux = false;
    for (let i = 0; i < typees.length; i++) {
      for (let j = i + 1; j < typees.length; j++) {
        const [a, b] = [types.get(i)!, types.get(j)!];
        if (cout(b, i) + cout(a, j) < cout(a, i) + cout(b, j) - 1e-9) {
          types.set(i, b);
          types.set(j, a);
          mieux = true;
        }
      }
      // Un type resté libre irait-il mieux ici ?
      const k = typesLibres.findIndex((t) => cout(t, i) < cout(types.get(i)!, i) - 1e-9);
      if (k >= 0) {
        typesLibres.push(types.get(i)!);
        types.set(i, typesLibres.splice(k, 1)[0]);
        mieux = true;
      }
    }
  }
  const petites = new Set<number>();
  typees.forEach((s, i) => {
    const relief = reliefs[i] ?? 0;
    const type = types.get(i)!;
    if (type.petit) petites.add(s.id);
    s.nom = type.n;
    s.texte = `${type.t} ${choisir(r, type.details)}${r() < 0.65 ? ` ${choisir(r, theme.ambiances)}` : ''}`;
    s.noms = { ...theme.noms, ...type.noms };
    // Les plans du type qui ne dépassent pas le relief voulu, du plus construit au plus simple, puis de quoi se rabattre.
    const plans = melanger(r, type.plans.filter((pl) => PLANS[pl] <= relief)).sort((a, b) => PLANS[b] - PLANS[a]);
    projets.set(s.id, { plans: [...plans, 'meuble', 'vide'], haut: type.haut ?? theme.haut, bas: type.bas ?? theme.bas, relief });
    if (s.genre === 'combat') {
      s.gabarit = (s.profondeur <= 1 ? faciles.shift() ?? durs.shift() : durs.shift()) ?? 'equipe';
    }
    if (s.genre === 'rencontre') s.rencontre = { id: rencontres[iRencontre++ % 2], etape: 'debut' };
    if (s.genre === 'piege') s.piege = { id: pieges[iPiege++ % pieges.length], etape: 'question' };
  });

  // Les salles calmes. D'abord des scènes, des situations ouvertes où la table décide ; puis une curiosité, qui
  // rapporte le tracé des lieux, un point faible, un abri ou une réserve. Chacune va au niveau qui lui convient.
  const fragiles = Object.keys(theme.defs).filter((k) => k !== 'boss' && theme.defs[k].vul.length);
  const calmes = autres.filter((s, i) => s.genre === 'calme' && !(vestibule && i === 0));
  const nbScenes = Math.min(Object.values(theme.scenes).filter((x) => !x.lieu).length, calmes.length - (calmes.length > 1 ? 1 : 0));
  type Calme = { scene?: string; effet?: Effet; ou?: Place };
  const scenes: Calme[] = Object.keys(theme.scenes).filter((id) => !theme.scenes[id].lieu).map((id) => ({ scene: id, ou: theme.scenes[id].ou }));
  const curiosites: Calme[] = (['plan', 'savoir', 'abri', 'reserve'] as Effet[]).filter((x) => x !== 'savoir' || fragiles.length).map((effet) => ({ effet, ou: theme.curiosites[effet].ou }));
  /** Toutes les façons de prendre `n` éléments dans l'ordre. */
  const arrangements = (xs: Calme[], n: number): Calme[][] => (n === 0 ? [[]] : xs.flatMap((x, i) => arrangements([...xs.slice(0, i), ...xs.slice(i + 1)], n - 1).map((reste) => [x, ...reste])));
  // Peu de salles calmes : on essaie tous les tirages et tous les rangements, et on tire au sort parmi ceux qui
  // déplacent le moins. Le hasard choisit donc les scènes, mais pas au prix d'une salle à contresens.
  const gene = (xs: Calme[]) => xs.reduce((n, x, i) => n + horsDePlace(x.ou, calmes[i]), 0);
  const essais = arrangements(scenes, nbScenes).flatMap((a) =>
    arrangements(curiosites, calmes.length - nbScenes).flatMap((b) => {
      // Les scènes et les curiosités se partagent les salles de toutes les façons possibles.
      const lots = [...a.map((x) => ({ x, scene: true })), ...b.map((x) => ({ x, scene: false }))];
      return arrangements(lots.map((l) => l.x), lots.length);
    }),
  );
  const moindre = Math.min(...essais.map(gene));
  const range = essais.length ? choisir(r, essais.filter((e) => gene(e) <= moindre + 0.3)) : [];
  calmes.forEach((s, i) => {
    const x = range[i];
    if (x.scene) {
      const D = theme.scenes[x.scene];
      s.nom = D.n;
      s.texte = D.t;
      s.scene = { id: x.scene, etape: 'debut', vus: {}, or: 0 };
      // Un point faible promis sans dire lequel : celui d'une créature ordinaire du donjon.
      if (fragiles.length) {
        const cle = choisir(r, fragiles);
        s.scene.savoir = { cle, degats: choisir(r, theme.defs[cle].vul) };
      }
    } else {
      const effet = x.effet!;
      const C = theme.curiosites[effet];
      s.nom = C.n;
      s.texte = `${C.t}${r() < 0.5 ? ` ${choisir(r, theme.ambiances)}` : ''}`;
      s.curiosite = { effet, etape: effet === 'abri' ? 'fini' : 'debut', dd: choisir(r, [11, 13, 15]) };
      if (effet === 'abri') s.abri = true;
      if (effet === 'savoir') {
        const cle = choisir(r, fragiles);
        Object.assign(s.curiosite, { cle, degats: choisir(r, theme.defs[cle].vul) });
      }
    }
    projets.set(s.id, { plans: ['meuble', 'vide'], haut: theme.haut, bas: theme.bas, relief: 0 });
  });
  // Les salles de passage : un nom, une phrase, un plan simple.
  const passages = melanger(r, theme.vides ?? []);
  autres.filter((s) => s.genre === 'vide').forEach((s, i) => {
    const V = passages[i % passages.length];
    s.nom = V.n;
    s.texte = `${V.t}${r() < 0.4 ? ` ${choisir(r, theme.ambiances)}` : ''}`;
    projets.set(s.id, { plans: r() < 0.6 ? ['meuble', 'vide'] : ['vide'], haut: theme.haut, bas: theme.bas, relief: 0 });
  });
  // Ce qu'il y a à étudier dès l'entrée : la description reste celle de l'entrée.
  if (duSeuil) {
    const D = theme.scenes[duSeuil];
    Object.assign(autres[0], { nom: D.n, texte: D.t, scene: { id: duSeuil, etape: 'debut', vus: {}, or: 0 } });
    projets.set(autres[0].id, { plans: ['vide', 'meuble'], haut: theme.haut, bas: theme.bas, relief: 0 });
  }
  // On se bat dès l'entrée : une composition simple.
  if (theme.chauffe) salles[0].gabarit = choisir(r, GABARITS_FACILES);
  // Un escalier se voit en entrant : la description le dit.
  for (const s of salles) {
    if (s.portes[F.sens]) s.texte += ` ${F.suite}`;
    if (s.portes[DIRS[F.sens].o]) s.texte += ` ${F.retour}`;
  }

  // Les combats surprenants : un ou deux par donjon, jamais le premier, chacun avec un rôle différent.
  const candidats = melanger(r, autres.filter((s, i) => i > 0 && s.genre === 'combat'));
  const roles = melanger(r, Object.keys(theme.speciaux));
  const nbSpeciaux = c.longueur === 'long' || c.longueur === 'expedition' ? 2 : c.longueur === 'moyen' ? 1 : r() < 0.6 ? 1 : 0;
  candidats.slice(0, nbSpeciaux).forEach((s, i) => (s.special = roles[i % roles.length]));

  // Le rite du donjon : ses parties poussent dans des salles différentes. D'abord là où un gardien veille, puis
  // derrière un piège, puis ailleurs, en les répartissant entre les niveaux. Jamais dans une scène ni une rencontre.
  if (theme.rite) {
    const gardees = autres.filter((s) => s.special && theme.gardes?.[s.special]);
    const piegee = melanger(r, autres.filter((s) => s.genre === 'piege')).slice(0, 1);
    const reste = melanger(r, autres.filter((s) => !gardees.includes(s) && !piegee.includes(s) && (s.genre === 'combat' || s.genre === 'piege' || s.curiosite)));
    const choisies = [...gardees, ...piegee];
    const parNiveau = (e: number) => choisies.filter((s) => s.etage === e).length;
    while (choisies.length < theme.rite.pieces.length && reste.length) {
      reste.sort((a, b) => parNiveau(a.etage ?? 0) - parNiveau(b.etage ?? 0));
      choisies.push(reste.shift()!);
    }
    const rangs = melanger(r, theme.rite.pieces.map((_, i) => i));
    choisies.slice(0, theme.rite.pieces.length).forEach((s, k) => {
      s.piece = { i: rangs[k], prise: false };
      s.texte += ` ${theme.rite!.pieces[rangs[k]].t}`;
    });
  }

  // Des corps, dans les deux premiers niveaux : ceux qui sont entrés avant le groupe ne sont pas allés loin.
  if (theme.corps) {
    const lieux = melanger(r, autres.filter((s, i) => (s.etage ?? 0) <= 1 && !s.scene && !s.rencontre && !(vestibule && i === 0)));
    melanger(r, theme.corps.map((_, i) => i)).slice(0, lieux.length).forEach((i, k) => {
      lieux[k].corps = { i, fouille: false, or: 0 };
      lieux[k].texte += ` ${theme.corps![i].t}`;
    });
  }

  // Une expédition a sa très grande salle : un combat ordinaire, loin de l'entrée, où des tireurs tiennent le
  // terrain. Si aucun combat ordinaire n'a de tireurs, elle échange sa composition avec une salle qui en a.
  if (c.longueur === 'expedition') {
    const tire = (s: Salle) => !!s.gabarit && GABARITS[s.gabarit].some(([chassis]) => chassis === 'tireur');
    const ordinaires = autres.filter((s) => s.genre === 'combat' && !s.special && !(vestibule && s === autres[0]));
    // D'abord une pièce qu'on imagine grande, loin de l'entrée ; les tireurs, on peut toujours les y amener.
    const note = (s: Salle) => (petites.has(s.id) ? 0 : 8) + (s.profondeur >= 2 ? 4 : 0) + (tire(s) ? 2 : 0) + Math.min(2, projets.get(s.id)!.relief) + (s.piece ? 0 : 1);
    const grande = [...ordinaires].sort((a, b) => note(b) - note(a))[0];
    if (grande) {
      if (!tire(grande)) {
        const autre = autres.find((s) => s !== grande && tire(s));
        const voulu = autre?.gabarit ?? 'gardes';
        if (autre) autre.gabarit = grande.gabarit;
        grande.gabarit = voulu;
      }
      grande.vaste = true;
      grande.texte += ' La salle est immense : on en distingue mal le fond.';
    }
  }

  // Les dimensions (plus grandes pour une salle construite), les portes, les verrous.
  let verrous = 0;
  for (const s of salles) {
    const relief = projets.get(s.id)!.relief;
    if (s.vaste) [s.l, s.h] = [entier(r, 15, 17), entier(r, 11, 12)];
    else if (s.genre === 'boss') [s.l, s.h] = [10, 9];
    else if (s.genre === 'vide') [s.l, s.h] = [entier(r, 5, 7), entier(r, 4, 6)];
    else if (relief >= 2) [s.l, s.h] = [entier(r, 8, 10), entier(r, 6, 8)];
    else [s.l, s.h] = [entier(r, 6, 10), entier(r, 5, 8)];
  }
  for (const s of salles) {
    // Deux escaliers dans la même salle ne prennent pas le même angle.
    const angles = melanger(r, [0, 1, 2, 3]);
    for (const k of Object.keys(s.portes) as Dir[]) {
      const p = s.portes[k]!;
      if (estEscalier(k)) {
        p.pos = angles.pop()!;
        continue;
      }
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
  // Des passages dérobés : une ou deux salles en cul-de-sac, hors du chemin du cœur, dont la porte ne se voit pas.
  // Un tirage à part : il ne change rien au reste du donjon.
  const nbSecrets = c.longueur === 'expedition' ? 2 : c.longueur === 'long' ? 1 : 0;
  if (nbSecrets) {
    const rs = mulberry(hacher(`${theme.id}|${c.graine.toUpperCase()}|${c.longueur}|secret`));
    // Ni la très grande salle ni un combat de gardiens : ce sont les temps forts du donjon. Une salle qui porte une
    // partie du rite ne passe qu'après les autres, et trois fois sur dix seulement.
    const possibles = melanger(rs, autres.filter((s, i) => i > 0 && Object.keys(s.portes).length === 1 && s.genre !== 'vide' && !s.vaste && !s.special));
    const avecPartie = rs() < 0.3;
    const candidates = [...possibles.filter((s) => !s.piece), ...possibles.filter((s) => s.piece && avecPartie)];
    const cachees: Salle[] = [];
    for (const s of candidates) {
      if (cachees.length >= nbSecrets) break;
      const [k, porte] = Object.entries(s.portes)[0] as [Dir, Porte];
      const devant = salles[porte.vers];
      // Ni par un escalier, ni depuis l'entrée ; pas deux dans la même salle, et une seule qui cache une partie du rite.
      if (estEscalier(k) || devant.id === 0 || cachees.some((x) => Object.values(x.portes)[0]!.vers === devant.id) || (s.piece && cachees.some((x) => x.piece))) continue;
      const dd = choisir(rs, [13, 15]);
      for (const q of [porte, devant.portes[DIRS[k].o]!]) Object.assign(q, { secret: true, verrou: false, dd });
      if (rs() < 0.5) devant.texte += ` ${choisir(rs, INDICES_PASSAGE)}`;
      cachees.push(s);
    }
  }
  for (const s of salles) amenager(r, s, projets.get(s.id)!);
  return salles;
}

/* ---------- l'aménagement d'une salle ---------- */

/** Essaie les plans dans l'ordre ; garde le premier qui donne une salle où l'on circule partout. */
function amenager(r: Alea, s: Salle, projet: { plans: string[]; haut: string; bas: string }): void {
  for (const plan of projet.plans) {
    for (let essai = 0; essai < 4; essai++) {
      const a = atelier(r, s, projet.haut, projet.bas);
      if (a.fabriquer(plan) && praticable(s, a.decors, a.zones)) {
        Object.assign(s, { plan, relief: PLANS[plan], decors: a.decors, zones: a.zones });
        agrandirMeubles(s);
        return;
      }
    }
  }
}

/**
 * Un meuble encombrant (un lit et ses fauteuils, une longue table) prend plus d'une case. On l'étend autour de
 * la case que le plan lui a donnée, s'il y a la place sans gêner une porte ; sinon il reste sur une case. Un
 * meuble se franchit : l'agrandir n'enferme personne.
 */
function agrandirMeubles(s: Salle): void {
  const [gl, gh] = gabaritDe(s.noms.abri ?? '');
  if (gl * gh === 1) return;
  const portes = casesDesPortes(s);
  const presDunePorte = (x: number, y: number) => portes.some(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) <= 1);
  let surface = s.decors.filter((d) => d.t === 'abri').length;
  for (const d of s.decors.filter((x) => x.t === 'abri')) {
    // Pas plus d'un cinquième de la salle sous les meubles.
    if (surface + gl * gh - 1 > (s.l * s.h) / 5) break;
    const [ox, oy] = [d.x, d.y];
    essais: for (const [l, h] of gl === gh ? [[gl, gh]] : [[gl, gh], [gh, gl]]) {
      for (let dx = 0; dx < l; dx++)
        for (let dy = 0; dy < h; dy++) {
          const grand: Decor = { ...d, x: ox - dx, y: oy - dy, l, h };
          if (peutAller(s, d, grand.x, grand.y, l, h) && casesDe(grand).every(([x, y]) => (x === ox && y === oy) || !presDunePorte(x, y))) {
            Object.assign(d, { x: grand.x, y: grand.y, l, h });
            surface += l * h - 1;
            break essais;
          }
        }
    }
  }
}

function atelier(r: Alea, s: Salle, haut: string, bas: string) {
  const portes = casesDesPortes(s);
  const pres = (x: number, y: number) => portes.some(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y)) <= 1);
  const pris = new Set<string>();
  const decors: Decor[] = [];
  const zones: Zone[] = [];
  const reserver = (x: number, y: number) => void pris.add(`${x},${y}`);
  const libre = (x: number, y: number) => x >= 0 && y >= 0 && x < s.l && y < s.h && !pris.has(`${x},${y}`) && !pres(x, y);
  const poser = (t: TypeDecor, x: number, y: number): boolean => {
    if (!libre(x, y)) return false;
    reserver(x, y);
    decors.push({ t, x, y });
    return true;
  };
  /** Des éléments isolés, à l'écart des murs. */
  const semis = (t: TypeDecor, n: number) => {
    for (let essais = 0; n > 0 && essais < 40; essais++) if (poser(t, entier(r, 1, s.l - 2), entier(r, 1, s.h - 2))) n--;
  };
  /** Un amas d'un seul tenant. */
  const amas = (t: TypeDecor, n: number) => {
    let x = entier(r, 1, s.l - 2);
    let y = entier(r, 1, s.h - 2);
    for (let essais = 0; n > 0 && essais < 40; essais++) {
      if (poser(t, x, y)) n--;
      const k = choisir(r, ORDRE_DIRS);
      x = Math.min(s.l - 1, Math.max(0, x + DIRS[k].dx));
      y = Math.min(s.h - 1, Math.max(0, y + DIRS[k].dy));
    }
  };

  /** Piliers en motif régulier : quatre aux angles, deux rangées, ou un massif central. */
  const piliers = (): boolean => {
    const cx = Math.floor(s.l / 4);
    const cy = Math.max(1, Math.floor(s.h / 4));
    const motif = entier(r, 0, 2);
    let points: [number, number][] = [];
    if (motif === 0) points = [[cx, cy], [s.l - 1 - cx, cy], [cx, s.h - 1 - cy], [s.l - 1 - cx, s.h - 1 - cy]];
    else if (motif === 1) for (let x = 1; x < s.l - 1; x += 2) points.push([x, cy], [x, s.h - 1 - cy]);
    else {
      const mx = Math.floor((s.l - 1) / 2);
      const my = Math.floor((s.h - 1) / 2);
      points = [[mx, my], [mx + 1, my], [mx, my + 1], [mx + 1, my + 1]];
    }
    return points.filter(([x, y]) => poser('obstacle', x, y)).length >= 2;
  };

  /** Une estrade de deux cases de profondeur le long d'un mur sans porte. À 3 m, on y monte par un escalier. */
  const estrade = (hauteur: number): boolean => {
    for (const mur of melanger(r, ORDRE_DIRS.filter((k) => !s.portes[k] && s.entree?.dir !== k))) {
      const long = surMur(mur) ? s.l : s.h;
      const caseEn = (i: number, j: number): [number, number] => (surMur(mur) ? [i, mur === 'N' ? j : s.h - 1 - j] : [mur === 'O' ? j : s.l - 1 - j, i]);
      // La plus longue portion du mur où l'estrade reste loin des portes des murs voisins.
      let debut = 0;
      let fin = 0;
      let depuis = -1;
      for (let i = 0; i <= long; i++) {
        const ok = i < long && [0, 1].every((j) => !pres(...caseEn(i, j)));
        if (ok && depuis < 0) depuis = i;
        if (!ok && depuis >= 0) {
          if (i - depuis > fin - debut) [debut, fin] = [depuis, i];
          depuis = -1;
        }
      }
      if (fin - debut < 4) continue;
      const a = caseEn(debut, 0);
      const b = caseEn(fin - 1, 1);
      const z: Zone = { t: 'haut', nom: haut, x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), l: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1, hauteur, escaliers: [] };
      if (hauteur > 1.5) {
        for (const i of fin - debut >= 7 ? [debut + 1, fin - 2] : [Math.floor((debut + fin - 1) / 2)]) {
          z.escaliers.push(caseEn(i, 1));
          reserver(...caseEn(i, 1));
          reserver(...caseEn(i, 2));
        }
      }
      zones.push(z);
      return true;
    }
    return false;
  };

  /** Une fosse au milieu de la salle. À 3 m, deux escaliers se font face. */
  const fosse = (hauteur: number): boolean => {
    const l = Math.min(s.l - 4, entier(r, 3, 5));
    const h = Math.min(s.h - 4, entier(r, 2, 3));
    if (l < 3 || h < 2) return false;
    const x = Math.floor((s.l - l) / 2);
    const y = Math.floor((s.h - h) / 2);
    const z: Zone = { t: 'bas', nom: bas, x, y, l, h, hauteur, escaliers: [] };
    if (hauteur > 1.5) {
      const my = y + Math.floor(h / 2);
      z.escaliers.push([x, my], [x + l - 1, my]);
      for (const cx of [x - 1, x, x + l - 1, x + l]) reserver(cx, my);
    }
    zones.push(z);
    return true;
  };

  /** Une bande dangereuse qui coupe la salle en deux, franchie par un ou deux passages. */
  const faille = (): boolean => {
    for (const verticale of melanger(r, [true, false])) {
      const long = verticale ? s.l : s.h;
      const travers = verticale ? s.h : s.l;
      const largeur = long >= 9 && r() < 0.5 ? 2 : 1;
      for (const decalage of melanger(r, [0, -1, 1])) {
        const i0 = Math.floor((long - largeur) / 2) + decalage;
        if (i0 < 2 || i0 + largeur - 1 > long - 3) continue;
        const cases: [number, number][] = [];
        for (let i = i0; i < i0 + largeur; i++) for (let j = 0; j < travers; j++) cases.push(verticale ? [i, j] : [j, i]);
        if (cases.some(([x, y]) => !libre(x, y))) continue;
        const passages = travers >= 7 ? [entier(r, 1, 2), entier(r, travers - 3, travers - 2)] : [entier(r, 1, travers - 2)];
        for (const [x, y] of cases) {
          if (passages.includes(verticale ? y : x)) reserver(x, y);
          else poser('danger', x, y);
        }
        return true;
      }
    }
    return false;
  };

  const hauteurAuHasard = () => (r() < 0.5 ? 1.5 : 3);
  const fabriques: Record<string, () => boolean> = {
    // Presque nue : parfois un seul meuble.
    vide: () => {
      if (r() < 0.4) semis('abri', 1);
      return true;
    },
    meuble: () => {
      semis('abri', entier(r, 2, 4));
      if (r() < 0.3) semis('obstacle', 1);
      return true;
    },
    piliers,
    encombre: () => {
      amas('difficile', entier(r, 3, 5));
      amas('difficile', entier(r, 3, 5));
      semis('abri', entier(r, 1, 2));
      return true;
    },
    estrade: () => {
      if (!estrade(hauteurAuHasard())) return false;
      if (r() < 0.5) semis('abri', entier(r, 1, 2));
      return true;
    },
    fosse: () => {
      if (!fosse(hauteurAuHasard())) return false;
      if (r() < 0.5) semis('obstacle', entier(r, 1, 2));
      return true;
    },
    bassins: () => {
      amas('danger', entier(r, 3, 5));
      amas('danger', entier(r, 3, 5));
      if (r() < 0.5) semis('obstacle', entier(r, 1, 2));
      return true;
    },
    faille,
    bastion: () => {
      if (!estrade(3)) return false;
      semis('obstacle', entier(r, 2, 3));
      amas('danger', 3);
      semis('abri', 1);
      return true;
    },
  };
  return {
    decors,
    zones,
    fabriquer: (plan: string) => {
      if (!(fabriques[plan] ?? fabriques.vide)()) return false;
      // Une très grande salle reste jouable à pied : de quoi s'abriter en la traversant sous les tirs.
      if (s.vaste) {
        semis('abri', entier(r, 4, 6));
        semis('obstacle', entier(r, 2, 4));
      }
      return true;
    },
  };
}

export const zoneEn = (zones: Zone[], x: number, y: number): Zone | undefined => zones.find((z) => x >= z.x && x < z.x + z.l && y >= z.y && y < z.y + z.h);

/**
 * Vrai si l'on peut aller partout à pied depuis l'entrée : aucune case libre n'est enfermée derrière
 * des obstacles ou une zone dangereuse, et une zone à 3 m se rejoint par son escalier.
 */
export function praticable(s: Salle, decors: Decor[], zones: Zone[]): boolean {
  const bloque = new Set(decors.filter((d) => d.t === 'obstacle' || d.t === 'danger').flatMap(casesDe).map(([x, y]) => `${x},${y}`));
  const escalier = (z: Zone, x: number, y: number) => z.escaliers.some(([ex, ey]) => ex === x && ey === y);
  const passe = (ax: number, ay: number, bx: number, by: number): boolean => {
    const za = zoneEn(zones, ax, ay);
    const zb = zoneEn(zones, bx, by);
    if (za === zb) return true;
    if (za && za.hauteur > 1.5 && !escalier(za, ax, ay)) return false;
    if (zb && zb.hauteur > 1.5 && !escalier(zb, bx, by)) return false;
    return true;
  };
  const depart = casesDesPortes(s)[0] ?? [0, 0];
  const vues = new Set([`${depart[0]},${depart[1]}`]);
  const file = [depart];
  while (file.length) {
    const [x, y] = file.shift()!;
    for (const k of ORDRE_DIRS) {
      const nx = x + DIRS[k].dx;
      const ny = y + DIRS[k].dy;
      const cle = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= s.l || ny >= s.h || vues.has(cle) || bloque.has(cle) || !passe(x, y, nx, ny)) continue;
      vues.add(cle);
      file.push([nx, ny]);
    }
  }
  return vues.size === s.l * s.h - bloque.size;
}

/** Le boss et son escorte : un petit monstre par tranche de trois PJ. */
export function compositionBoss(p: Partie): { type: string; n: number }[] {
  const t = p.reglages.theme;
  return [{ type: `${t}.boss`, n: 1 }, { type: `${t}.essaim`, n: Math.max(1, Math.round(p.reglages.n / 3)) }];
}

/** Une patrouille attirée par le bruit : un combat léger, cinq pions au plus. */
/** Les PV d'un monstre de ce type dans cette salle, avant le petit aléa individuel. */
export function pvNominaux(p: Partie, s: Salle, type: string): number {
  const c = p.reglages;
  const def = DEFS[type];
  const B = base(c.niveau);
  // Un adversaire seul suit le nombre de PJ. Il était déjà à la hauteur : le renfort du niveau 5 n'est pas pour lui.
  if (def.solo) return (B.pv / (c.niveau >= PALIER.niveau ? PALIER.pv : 1)) * def.pvM * def.solo * c.n * DIFF[c.difficulte].pv;
  return B.pv * def.pvM * (s.echellePv ?? 1);
}

/** L'XP d'un monstre de ce type pour ce groupe, avec des PV multipliés par `echelle`. */
function xpDe(p: Partie, type: string, echelle = 1): number {
  return valeurType(p, type, base(p.reglages.niveau).pv * DEFS[type].pvM * echelle).xp;
}

export function composerPatrouille(p: Partie): { type: string; n: number }[] {
  const c = p.reglages;
  // Légère : moins de la moitié du budget d'un combat ordinaire.
  const cible = budgetXp(c) * 0.4;
  const parts = GABARITS.nuee.map(([chassis, part]) => {
    const type = `${c.theme}.${chassis}`;
    return { type, n: Math.max(1, Math.round((cible * part) / xpDe(p, type))) };
  });
  while (parts.reduce((a, x) => a + x.n, 0) > 5) {
    parts.sort((a, b) => b.n - a.n);
    parts[0].n--;
  }
  return parts;
}

const valeurCr = (cr: string): number => (cr.includes('/') ? 1 / Number(cr.split('/')[1]) : Number(cr));

/**
 * Le monstre spécial d'un combat surprenant, choisi dans l'échelle de son rôle selon le niveau du groupe :
 * le plus fort dont le CR reste à la portée du groupe. Rien si même le plus faible est trop fort.
 */
export function choisirSpecial(p: Partie, role: string): { type: string; n: number } | null {
  const c = p.reglages;
  const theme = themeDe(p);
  const echelle = theme.speciaux[role] ?? [];
  // Un monstre inventé suit le niveau du groupe : toujours à sa portée, sauf au niveau 1, trop fragile pour ses sorts.
  const invente = echelle.find((id) => theme.defs[id]);
  if (invente) return c.niveau < 2 ? null : { type: `${c.theme}.${invente}`, n: c.n >= 6 ? 2 : 1 };
  const plafond = Math.max(c.niveau / 2 + 0.5, c.niveau - 2.5);
  const bloc = [...echelle].reverse().find((id) => valeurCr(theme.blocs[id].fixe!.cr) <= plafond);
  if (!bloc) return null;
  const cr = valeurCr(theme.blocs[bloc].fixe!.cr);
  // Un de plus pour un grand groupe, et le double s'il est nettement plus faible que le groupe.
  const n = Math.min(3, (c.n >= 6 ? 2 : 1) * (cr <= c.niveau / 4 ? 2 : 1));
  return { type: `${c.theme}.${bloc}`, n };
}

/** Combien de monstres de chaque type pour cette salle et ce groupe. Fixe aussi l'échelle de PV de la salle. */
/** L'XP visé pour le combat de cette salle : le budget officiel, un peu moins près de l'entrée, un peu plus au fond. */
export function cibleXp(p: Partie, s: Salle): number {
  // De 0,8 fois le budget près de l'entrée à 1,2 fois aux portes du cœur, quelle que soit la taille du donjon.
  const fond = Math.max(4, p.salles.find((x) => x.genre === 'boss')?.profondeur ?? 4);
  // Le combat de l'entrée n'est qu'une mise en jambes.
  const chauffe = s.genre === 'entree' ? (themeDe(p).chauffe ?? 1) : 1;
  return budgetXp(p.reglages) * (0.8 + 0.4 * Math.min(1, s.profondeur / fond)) * chauffe;
}
const ECHELLES_PV = [1, 0.85, 1.15, 1.3, 1.5, 1.75, 2];

export function composer(p: Partie, s: Salle): { type: string; n: number }[] {
  const c = p.reglages;
  // Un combat de gardiens : leur propre composition, sur tout le budget, sans personne d'autre.
  const garde = s.special ? themeDe(p).gardes?.[s.special] : undefined;
  const special = s.special && !garde ? choisirSpecial(p, s.special) : null;
  const cible = cibleXp(p, s);
  // Dans un combat surprenant, le monstre spécial prend sa part du budget ; l'escorte en garde au moins un tiers.
  const reste = special ? Math.max(cible / 3, cible - xpDe(p, special.type) * special.n) : cible;
  const parts = (garde ?? GABARITS[s.gabarit ?? 'equipe']).map(([chassis, part]) => {
    const type = `${c.theme}.${chassis}`;
    return { type, n: Math.max(1, Math.round((reste * part) / xpDe(p, type))) };
  });
  const total = () => parts.reduce((a, x) => a + x.n, 0) + (special?.n ?? 0);
  // Pas plus de trois pions de plus que de PJ, et jamais plus de 9 : au-delà, moins de monstres mais plus solides.
  // Le combat de l'entrée reste léger à mener aussi : moins de pions que de PJ.
  const plafond = s.genre === 'entree' ? Math.max(3, c.n - 1) : Math.min(9, c.n + 3);
  while (total() > plafond && parts.some((x) => x.n > 1)) {
    parts.sort((a, b) => b.n - a.n);
    parts[0].n--;
  }
  // Les PV de l'escorte comblent l'écart qui reste avec le budget.
  const xp = (e: number) => parts.reduce((a, x) => a + x.n * xpDe(p, x.type, e), 0);
  s.echellePv = ECHELLES_PV.reduce((mieux, e) => (Math.abs(xp(e) - reste) < Math.abs(xp(mieux) - reste) ? e : mieux), 1);
  return special ? [{ type: special.type, n: special.n }, ...parts] : parts;
}

export type { Theme };

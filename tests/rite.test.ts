import { describe, expect, it } from 'vitest';
import { DEFS, GABARITS, THEMES } from '../src/contenu';
import { budgetXp } from '../src/moteur/echelle';
import { cibleXp, generer, SORTIES } from '../src/moteur/generation';
import * as A from '../src/moteur/partie';
import type { Don, Partie, Reglages } from '../src/moteur/types';

const reglages = (r: Partial<Reglages> = {}): Reglages => ({ theme: 'temple', n: 6, niveau: 5, difficulte: 'std', longueur: 'expedition', graine: 'RITE', ...r });
function aller(p: Partie, cible: number): void {
  const prec = new Map<number, number>([[p.ici, -1]]);
  const file = [p.ici];
  while (file.length) {
    const id = file.shift()!;
    for (const porte of Object.values(p.salles[id].portes)) if (!prec.has(porte.vers)) (prec.set(porte.vers, id), file.push(porte.vers));
  }
  const chemin: number[] = [];
  for (let id = cible; id !== p.ici; id = prec.get(id)!) chemin.unshift(id);
  for (const id of chemin) {
    const s = A.salleIci(p);
    A.forcerPorte(p, SORTIES.find((k) => s.portes[k]?.vers === id)!);
  }
}
/** Abat tout ce qui se bat dans la salle. */
const nettoyer = (p: Partie): void => {
  for (const m of A.salleIci(p).combat?.monstres ?? []) m.pv = 0;
};
/** Mène le groupe au cœur, ennemis abattus, après avoir cueilli `n` parties. */
function auBerceau(n: number, graine = 'RITE'): Partie {
  const p = A.nouvellePartie(reglages({ graine }));
  for (const s of p.salles.filter((x) => x.piece).slice(0, n)) {
    aller(p, s.id);
    nettoyer(p);
    A.prendrePiece(p);
  }
  aller(p, p.salles.find((s) => s.genre === 'boss')!.id);
  nettoyer(p);
  return p;
}

describe('le temple : ses parties et ses gardiens', () => {
  it('cinq parties en expédition, chacune dans sa salle, annoncée par la description', () => {
    const R = THEMES.temple.rite!;
    for (let i = 0; i < 150; i++) {
      const salles = generer(reglages({ graine: `T${i}` }));
      const avec = salles.filter((s) => s.piece);
      expect(avec).toHaveLength(5);
      expect(new Set(avec.map((s) => s.piece!.i)).size).toBe(5);
      for (const s of avec) {
        // Jamais à l'entrée, au cœur, dans une scène ou une rencontre : on la prend sans avoir à négocier.
        expect(['combat', 'piege', 'calme']).toContain(s.genre);
        expect(s.scene).toBeUndefined();
        expect(s.texte).toContain(R.pieces[s.piece!.i].t);
        expect(s.piece!.prise).toBe(false);
      }
      // Les deux gardiens veillent chacun sur une partie, et une autre attend derrière un piège.
      const gardees = salles.filter((s) => s.special);
      expect(gardees).toHaveLength(2);
      for (const s of gardees) expect(s.piece).toBeDefined();
      expect(avec.some((s) => s.genre === 'piege')).toBe(true);
      // Elles ne sont pas toutes au même niveau.
      expect(new Set(avec.map((s) => s.etage)).size).toBeGreaterThanOrEqual(2);
    }
  });

  it('les autres longueurs en ont aussi, autant que de salles qui s’y prêtent', () => {
    for (const [longueur, min] of [['court', 1], ['moyen', 3], ['long', 5]] as const) {
      for (let i = 0; i < 60; i++) {
        const n = generer(reglages({ longueur, graine: `L${i}` })).filter((s) => s.piece).length;
        expect(n).toBeGreaterThanOrEqual(min);
        expect(n).toBeLessThanOrEqual(5);
      }
    }
    // Un donjon sans rite n'en a pas.
    expect(generer(reglages({ theme: 'fort' })).some((s) => s.piece)).toBe(false);
  });

  it('un combat de gardiens ne compte que des gardiens, et un combat ordinaire aucun', () => {
    const gardiens = Object.values(THEMES.temple.gardes!).flatMap((g) => g.map(([id]) => `temple.${id}`));
    const ordinaires = new Set(Object.values(GABARITS).flatMap((g) => g.map(([id]) => `temple.${id}`)));
    for (let i = 0; i < 40; i++) {
      const p = A.nouvellePartie(reglages({ graine: `G${i}` }));
      for (const s of p.salles.filter((x) => x.genre === 'combat')) {
        aller(p, s.id);
        const types = A.salleIci(p).combat!.monstres.map((m) => m.type);
        expect(types.length).toBeGreaterThan(0);
        expect(types.length).toBeLessThanOrEqual(9);
        for (const t of types) {
          expect(DEFS[t]).toBeDefined();
          expect(gardiens.includes(t)).toBe(Boolean(s.special));
          if (!s.special) expect(ordinaires.has(t)).toBe(true);
        }
      }
    }
  });

  it('une partie gardée ne se prend qu’une fois le gardien abattu ; les autres se prennent tout de suite', () => {
    const p = A.nouvellePartie(reglages());
    const gardee = p.salles.find((s) => s.special)!;
    aller(p, gardee.id);
    expect(A.piecePrenable(gardee)).toBe(false);
    A.prendrePiece(p);
    expect(gardee.piece!.prise).toBe(false);
    nettoyer(p);
    expect(A.piecePrenable(gardee)).toBe(true);
    A.prendrePiece(p);
    expect(gardee.piece!.prise).toBe(true);
    expect(A.piecesDuRite(p).prises).toEqual([gardee.piece!.i]);
    // Derrière un piège : le piège n'empêche rien.
    const piegee = p.salles.find((s) => s.piece && s.genre === 'piege')!;
    aller(p, piegee.id);
    expect(A.piecePrenable(piegee)).toBe(true);
  });
});

describe('le rite au berceau', () => {
  it('ne s’ouvre qu’au cœur, une fois la souillure abattue', () => {
    const p = A.nouvellePartie(reglages());
    expect(A.riteOuvert(p)).toBe(false);
    aller(p, p.salles.find((s) => s.genre === 'boss')!.id);
    expect(A.riteOuvert(p)).toBe(false);
    A.accomplirRite(p, ['serment']);
    expect(p.rite).toBeUndefined();
    nettoyer(p);
    expect(A.riteOuvert(p)).toBe(true);
  });

  it('l’issue suit les parties réunies, et un second don la relève d’un cran', () => {
    const attendu: [number, Don[], string][] = [
      [5, ['serment'], 'entier'],
      [4, ['serment'], 'diminue'],
      [3, ['objet'], 'diminue'],
      [3, ['objet', 'serment'], 'entier'],
      [2, ['butin'], 'fragile'],
      [1, ['butin', 'objet', 'serment'], 'diminue'],
      [0, ['butin', 'objet', 'serment'], 'echec'],
      [5, [], 'echec'],
    ];
    for (const [n, dons, issue] of attendu) {
      const p = auBerceau(n);
      expect(A.issueDuRite(p, dons)).toBe(issue);
      A.accomplirRite(p, dons, 'Korgun');
      expect(p.rite!.issue).toBe(issue);
      expect(p.rite!.texte.length).toBeGreaterThan(40);
      expect(p.rite!.texte).not.toContain('{qui}');
      // On ne recommence pas.
      expect(A.riteOuvert(p)).toBe(false);
    }
  });

  it('le serment nomme qui la table désigne, ou personne en particulier', () => {
    const p = auBerceau(5);
    A.accomplirRite(p, ['serment'], 'Korgun et Lyra');
    expect(p.rite!.texte).toContain('par Korgun et Lyra.');
    expect(p.rite!.qui).toBe('Korgun et Lyra');
    const q = auBerceau(5);
    A.accomplirRite(q, ['serment']);
    expect(q.rite!.texte).toContain("par l'un de vous.");
    const r = auBerceau(5);
    A.accomplirRite(r, ['objet'], 'Korgun');
    expect(r.rite!.qui).toBeUndefined();
    expect(r.rite!.texte).not.toContain('Korgun');
  });

  it('rendre le butin vide la bourse et le sac, sauf la clef ; un rite manqué ne prend rien', () => {
    const p = auBerceau(5);
    p.or = 340;
    p.clef = true;
    p.butin = [{ n: THEMES.temple.clef.n, t: '', salle: '' }, { n: 'Potion de soins (Potion of Healing)', t: '', salle: '' }];
    A.accomplirRite(p, ['butin']);
    expect(p.or).toBe(0);
    expect(p.butin.map((o) => o.n)).toEqual([THEMES.temple.clef.n]);
    const q = auBerceau(0);
    q.or = 340;
    A.accomplirRite(q, ['butin']);
    expect(q.rite!.issue).toBe('echec');
    expect(q.or).toBe(340);
  });

  it('les textes du rite ne désignent jamais un personnage d’eux-mêmes', () => {
    const R = THEMES.temple.rite!;
    const textes = [R.berceau, R.prise, R.rien, R.sansDon, R.perdue, R.lien.r, R.lien.rate, ...Object.values(R.corps), ...Object.values(R.suite), ...Object.values(R.dehors), R.dons.butin.t, R.dons.objet.t, THEMES.temple.intro];
    for (const t of textes) expect(t).not.toMatch(/\{qui\}|celui qui a tué|paladin/i);
    expect(R.dons.serment.t).toContain('{qui}');
  });
});

describe('le temple : ce que la table comprend, et ce que ses choix laissent', () => {
  it("on se bat dès l'entrée, puis la fresque attend dans la seule salle qui suit : quelle que soit la graine", () => {
    for (const longueur of ['court', 'moyen', 'long', 'expedition'] as const) {
      for (let i = 0; i < 60; i++) {
        const p = A.nouvellePartie(reglages({ longueur, graine: `O${i}` }));
        const entree = p.salles[0];
        // Un combat de chauffe, ordinaire, bien en dessous du budget.
        expect(entree.combat!.monstres.length).toBeGreaterThan(0);
        expect(entree.combat!.monstres.length).toBeLessThan(p.reglages.n);
        expect(entree.special).toBeUndefined();
        expect(cibleXp(p, entree)).toBeLessThanOrEqual(budgetXp(p.reglages) * 0.5);
        for (const s of p.salles.filter((x) => x.genre === 'combat')) expect(cibleXp(p, s)).toBeGreaterThanOrEqual(budgetXp(p.reglages) * 0.8);
        // Une seule issue, qui mène à la fresque : une salle sans danger, où l'on ne trouve ni partie ni corps.
        const issues = Object.values(entree.portes);
        expect(issues).toHaveLength(1);
        const seuil = p.salles[issues[0].vers];
        expect(THEMES.temple.scenes[seuil.scene!.id].lieu).toBe('seuil');
        expect(seuil.genre).toBe('calme');
        expect(seuil.etage).toBe(0);
        expect(seuil.piece).toBeUndefined();
        expect(seuil.corps).toBeUndefined();
        expect(seuil.nom).toBe(THEMES.temple.scenes[seuil.scene!.id].n);
        expect(p.salles.filter((x) => x.scene?.id === seuil.scene!.id)).toHaveLength(1);
        // Six combats en expédition, cœur compris, en comptant celui de l'entrée.
        if (longueur === 'expedition') expect(p.salles.filter((x) => x.genre === 'combat' || x.genre === 'boss').length + 1).toBe(6);
      }
    }
    // Les autres donjons commencent comme avant : une entrée tranquille, plusieurs issues possibles, pas de fresque.
    for (const theme of ['saline', 'fort', 'tour', 'crypte']) {
      const p = A.nouvellePartie(reglages({ theme }));
      expect(p.salles[0].combat).toBeUndefined();
      expect(p.salles.some((x) => x.scene && THEMES[theme].scenes[x.scene.id].lieu)).toBe(false);
      expect(p.salles.some((x) => x.corps)).toBe(false);
    }
  });

  it("la fresque s'étudie sujet par sujet, sans rien à décider", () => {
    const p = A.nouvellePartie(reglages());
    nettoyer(p);
    const s = p.salles[Object.values(p.salles[0].portes)[0].vers];
    aller(p, s.id);
    const D = THEMES.temple.scenes[s.scene!.id];
    expect(D.choix).toHaveLength(0);
    // Le rite s'y lit sans connaître le dieu ; le reconnaître est plus dur.
    const rite = D.sujets.findIndex((x) => x.test && x.r.includes('berceau'));
    const dieu = D.sujets.findIndex((x) => x.test === 'Religion');
    expect(D.sujets[dieu].dd!).toBeGreaterThan(D.sujets[rite].dd!);
    A.sujetScene(p, rite, true);
    A.sujetScene(p, dieu, false);
    expect(s.scene!.vus).toEqual({ [rite]: 'dit', [dieu]: 'rate' });
    A.choisirScene(p, -1);
    expect(s.scene!.etape).toBe('debut');
  });

  it('deux corps au plus, dans les deux premiers niveaux, que l’on peut fouiller une fois', () => {
    for (let i = 0; i < 60; i++) {
      const p = A.nouvellePartie(reglages({ graine: `C${i}` }));
      const avec = p.salles.filter((s) => s.corps);
      expect(avec.length).toBeGreaterThanOrEqual(1);
      expect(avec.length).toBeLessThanOrEqual(2);
      for (const s of avec) {
        expect(s.etage).toBeLessThanOrEqual(1);
        expect(s.scene).toBeUndefined();
        expect(s.rencontre).toBeUndefined();
        expect(s.texte).toContain(THEMES.temple.corps![s.corps!.i].t);
      }
    }
    const p = A.nouvellePartie(reglages());
    const s = p.salles.find((x) => x.corps)!;
    aller(p, s.id);
    const [or, sac] = [p.or, p.butin.length];
    A.fouillerCorps(p);
    const C = THEMES.temple.corps![s.corps!.i];
    expect(p.or - or).toBe(s.corps!.or);
    expect(p.butin.length - sac).toBe((C.objets ?? []).length);
    expect(Boolean(s.corps!.or)).toBe(Boolean(C.or));
    A.fouillerCorps(p);
    expect(p.butin.length - sac).toBe((C.objets ?? []).length);
    // Ce qu'on a pris sur lui revient à la sortie.
    A.sortir(p);
    expect(p.echosSortie).toContain(C.dehors);
  });

  it("comprendre un lieu béni vaut pour tous les autres ; rater n'empêche pas de prendre", () => {
    const p = A.nouvellePartie(reglages());
    const [a, b] = p.salles.filter((s) => s.piece && !s.special);
    aller(p, a.id);
    nettoyer(p);
    A.etudierPiece(p, false);
    expect(a.piece!.lien).toBe('rate');
    expect(A.lienCompris(p)).toBe(false);
    A.etudierPiece(p, true);
    expect(a.piece!.lien).toBe('rate');
    A.prendrePiece(p);
    expect(a.piece!.prise).toBe(true);
    aller(p, b.id);
    A.etudierPiece(p, true);
    expect(A.lienCompris(p)).toBe(true);
  });

  it("une partie détruite ne se prend plus et manque au rite", () => {
    let p = A.nouvellePartie(reglages());
    for (let i = 0; !p.salles.some((x) => x.scene?.id === 'sapeur'); i++) p = A.nouvellePartie(reglages({ graine: `Q${i}` }));
    const s = p.salles.find((x) => x.scene?.id === 'sapeur')!;
    aller(p, s.id);
    const D = THEMES.temple.scenes.sapeur;
    A.choisirScene(p, D.choix.findIndex((c) => (c.suites ?? []).some((x) => x.quoi === 'perte')));
    const perdues = p.salles.filter((x) => x.piece?.perdue);
    expect(perdues).toHaveLength(1);
    expect(perdues[0].piece!.prise).toBe(false);
    // Dans une salle que rien ne garde et que le groupe n'avait pas encore vue, s'il en restait une.
    expect(perdues[0].special).toBeUndefined();
    aller(p, perdues[0].id);
    nettoyer(p);
    expect(A.piecePrenable(perdues[0])).toBe(false);
    A.prendrePiece(p);
    expect(A.piecesDuRite(p).prises).not.toContain(perdues[0].piece!.i);
    // Toutes les autres réunies, il en manque une : le Cœur n'est pas entier avec un seul don.
    for (const x of p.salles.filter((y) => y.piece && !y.piece.perdue)) {
      aller(p, x.id);
      nettoyer(p);
      A.prendrePiece(p);
    }
    expect(A.issueDuRite(p, ['serment'])).toBe('diminue');
  });

  it('la rencontre avec la rescapée laisse une trace à la sortie, différente selon son issue', () => {
    const vus = new Set<string>();
    for (const option of ['reussi', 'intimide', 'rate', 'laisser'] as const) {
      const p = A.nouvellePartie(reglages());
      aller(p, p.salles.find((s) => s.rencontre?.id === 'rescape')!.id);
      A.rencontre(p, option);
      expect(A.salleIci(p).rencontre!.etape).toBe('fini');
      A.sortir(p);
      expect(p.echosSortie).toHaveLength(1);
      vus.add(p.echosSortie![0]);
    }
    expect(vus.size).toBe(4);
  });

  it("payer le passage aux pillards n'apporte aucun bienfait, seulement ce qu'ils savent", () => {
    const p = A.nouvellePartie(reglages());
    aller(p, p.salles.find((s) => s.rencontre?.id === 'gardien')!.id);
    A.rencontre(p, 'payer');
    expect(A.salleIci(p).rencontre!.issue).not.toContain('PV temporaires');
    expect(Object.values(p.connu['temple.boss'] ?? {})).toContain('vul');
    const q = A.nouvellePartie(reglages({ theme: 'crypte' }));
    aller(q, q.salles.find((s) => s.rencontre?.id === 'gardien')!.id);
    A.rencontre(q, 'payer');
    expect(A.salleIci(q).rencontre!.issue).toContain('PV temporaires');
  });
});

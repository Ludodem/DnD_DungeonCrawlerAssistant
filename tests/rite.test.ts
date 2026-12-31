import { describe, expect, it } from 'vitest';
import { DEFS, GABARITS, THEMES } from '../src/contenu';
import { generer, SORTIES } from '../src/moteur/generation';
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
    for (const [longueur, min] of [['court', 2], ['moyen', 4], ['long', 5]] as const) {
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
    expect(A.piecesDuRite(p)).toEqual({ prises: [gardee.piece!.i], total: 5 });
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
    const textes = [R.berceau, R.prise, R.rien, R.sansDon, ...Object.values(R.corps), ...Object.values(R.suite), R.dons.butin.t, R.dons.objet.t];
    for (const t of textes) expect(t).not.toMatch(/\{qui\}|celui qui a tué|paladin/i);
    expect(R.dons.serment.t).toContain('{qui}');
  });
});

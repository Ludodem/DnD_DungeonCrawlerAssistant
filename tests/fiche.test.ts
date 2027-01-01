import { describe, expect, it } from 'vitest';
import { lancerCombat } from '../src/moteur/combat';
import { actif, ordre } from '../src/moteur/ordre';
import * as A from '../src/moteur/partie';
import type { Partie, Salle } from '../src/moteur/types';

function scene(): { p: Partie; s: Salle } {
  const p = A.nouvellePartie({ theme: 'saline', n: 4, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'FICHE' }, [{ nom: 'Korgun' }, { nom: 'Lyra' }]);
  const s = A.salleIci(p);
  lancerCombat(p, s, [{ type: 'saline.meute', n: 3 }]);
  return { p, s };
}

describe("le dernier tour d'un ennemi ne tient de la place que tant qu'on s'en occupe", () => {
  it('se déplie quand il joue, et se replie quand un autre ennemi joue', () => {
    const { p, s } = scene();
    const [a, b, c] = s.combat!.monstres;
    A.tourMonstre(p, a.id);
    expect(a.dernier).toBeTruthy();
    expect(a.plie).toBe(false);
    A.tourMonstre(p, b.id);
    expect([a.plie, b.plie, c.plie]).toEqual([true, false, true]);
    // Noter qui a été touché ne replie rien : la table est encore dessus.
    A.pjTouche(p, b.id, false, (b.dernier ?? []).findIndex((l) => l.k === 'atk'), p.persos![0].id);
    expect(b.plie).toBe(false);
  });

  it("se replie dès qu'un personnage agit : dégâts, tour marqué, main prise", () => {
    for (const agir of [(p: Partie, cible: string) => A.degats(p, cible, 5, ''), (p: Partie) => A.tourPj(p, p.persos![0].id), (p: Partie) => A.prendreLaMain(p, p.persos![1].id)]) {
      const { p, s } = scene();
      const [a, b] = s.combat!.monstres;
      A.tourMonstre(p, a.id);
      expect(a.plie).toBe(false);
      agir(p, b.id);
      expect(a.plie).toBe(true);
      // Le détail n'est pas perdu : on peut le rouvrir.
      expect(a.dernier).toBeTruthy();
      A.plierTour(p, a.id, false);
      expect(a.plie).toBe(false);
    }
  });

  it('la table peut le replier elle-même, et une réaction le rouvre', () => {
    const { p, s } = scene();
    const a = s.combat!.monstres[0];
    A.tourMonstre(p, a.id);
    A.plierTour(p, a.id, true);
    expect(a.plie).toBe(true);
    A.opportunite(p, a.id);
    expect(a.reac).toBeTruthy();
    expect(a.plie).toBe(false);
  });
});

describe("qui a été touché : chaque attaque a ses propres notes", () => {
  const coup = (m: { dernier: unknown }) => (m.dernier as { k: string }[]).findIndex((l) => l.k === 'atk');
  const subis = (p: Partie) => (p.journal ?? []).filter((f) => f.k === 'subi');

  it("une note prise dans un combat ne réapparaît pas au combat suivant", () => {
    const { p, s } = scene();
    const a = s.combat!.monstres[0];
    A.tourMonstre(p, a.id);
    A.pjTouche(p, a.id, false, coup(a), 'j0');
    // Touché, ou critique d'emblée si l'ennemi a fait 20 naturel : dans les deux cas, c'est noté.
    expect(A.toucheNotee(p, a, false, coup(a), 'j0').cran).toBeGreaterThan(0);
    A.clore(p);
    // Un nouveau combat : les pions reprennent les mêmes noms, et rejouent leur premier tour.
    lancerCombat(p, s, [{ type: 'saline.meute', n: 3 }]);
    const b = s.combat!.monstres[0];
    expect(b.id).toBe(a.id);
    A.tourMonstre(p, b.id);
    expect(A.toucheNotee(p, b, false, coup(b), 'j0').cran).toBe(0);
    // La noter ici ajoute un coup subi, sans toucher à celui du premier combat.
    A.pjTouche(p, b.id, false, coup(b), 'j0');
    expect(subis(p)).toHaveLength(2);
    expect(new Set(subis(p).map((f) => f.combat)).size).toBe(2);
  });

  it("d'un round à l'autre, et d'une réaction à l'autre, rien ne reste coché", () => {
    const { p, s } = scene();
    const a = s.combat!.monstres[0];
    // Une attaque d'opportunité, puis une autre avant qu'il ait rejoué : la table lui a rendu sa réaction.
    A.tourMonstre(p, a.id);
    A.pjTouche(p, a.id, false, coup(a), 'j0');
    A.opportunite(p, a.id);
    A.pjTouche(p, a.id, true, 0, 'j1');
    A.basculerReaction(p, a.id);
    A.opportunite(p, a.id);
    expect(a.reac).toBeTruthy();
    expect(A.toucheNotee(p, a, true, 0, 'j1').cran).toBe(0);
    A.roundSuivant(p);
    A.tourMonstre(p, a.id);
    expect(A.toucheNotee(p, a, false, coup(a), 'j0').cran).toBe(0);
    expect(subis(p)).toHaveLength(2);
  });

  it("appuyer plusieurs fois ne compte jamais deux fois, et la mort de l'ennemi n'efface rien", () => {
    const { p, s } = scene();
    const a = s.combat!.monstres[0];
    A.tourMonstre(p, a.id);
    const i = coup(a);
    A.pjTouche(p, a.id, false, i, 'j0');
    const touche = A.toucheNotee(p, a, false, i, 'j0').montant;
    A.pjTouche(p, a.id, false, i, 'j0'); // critique
    expect(subis(p)).toHaveLength(1);
    A.pjTouche(p, a.id, false, i, 'j0'); // plus rien
    expect(subis(p)).toHaveLength(0);
    A.pjTouche(p, a.id, false, i, 'j0'); // touché de nouveau
    expect(subis(p).map((f) => (f as { montant: number }).montant)).toEqual([touche]);
    A.degats(p, a.id, 999, '');
    expect(a.mort).toBe(true);
    A.clore(p);
    expect(subis(p).map((f) => (f as { montant: number }).montant)).toEqual([touche]);
  });
});

describe("le tour d'un ennemi est joué quand la table le valide", () => {
  const avecOrdre = () => {
    const x = scene();
    A.fixerInitiatives(x.p, { j0: 1, j1: 1 });
    return x;
  };
  const medaillon = (p: Partie, s: Salle, id: string) => ordre(p, s).find((c) => c.id === id)!;

  it('il garde la main après « Jouer son tour », puis le bouton grise son médaillon, replie son tour et passe la main', () => {
    const { p, s } = avecOrdre();
    const [a, b] = s.combat!.monstres;
    A.tourMonstre(p, a.id);
    expect(medaillon(p, s, a.id)).toMatchObject({ joue: false, enCours: true });
    expect(actif(p, s)!.id).toBe(a.id);
    A.validerTour(p, a.id);
    expect(medaillon(p, s, a.id).joue).toBe(true);
    expect(a.plie).toBe(true);
    expect(actif(p, s)!.id).toBe(b.id);
    // Relire son tour ensuite ne lui rend pas la main.
    A.plierTour(p, a.id, false);
    expect(medaillon(p, s, a.id).joue).toBe(true);
    expect(actif(p, s)!.id).toBe(b.id);
  });

  it("sans appui sur le bouton, l'action suivante le valide : un autre ennemi joue, un personnage frappe ou finit son tour, le round change", () => {
    const suites: ((p: Partie, autre: string) => void)[] = [(p, autre) => A.tourMonstre(p, autre), (p, autre) => A.degats(p, autre, 3, ''), (p) => A.tourPj(p, 'j0'), (p) => A.prendreLaMain(p, 'j1')];
    for (const suite of suites) {
      const { p, s } = avecOrdre();
      const [a, b] = s.combat!.monstres;
      A.tourMonstre(p, a.id);
      suite(p, b.id);
      expect(a.enCours).toBeUndefined();
      expect(medaillon(p, s, a.id).joue).toBe(true);
    }
    const { p, s } = avecOrdre();
    const a = s.combat!.monstres[0];
    A.tourMonstre(p, a.id);
    A.roundSuivant(p);
    expect(a.enCours).toBeUndefined();
    expect(medaillon(p, s, a.id).joue).toBe(false);
  });

  it("noter qui a été touché, ou le faire réagir, ne valide pas son tour", () => {
    const { p, s } = avecOrdre();
    const a = s.combat!.monstres[0];
    A.tourMonstre(p, a.id);
    A.pjTouche(p, a.id, false, (a.dernier ?? []).findIndex((l) => l.k === 'atk'), 'j0');
    A.opportunite(p, a.id);
    expect(medaillon(p, s, a.id)).toMatchObject({ joue: false, enCours: true });
  });
});


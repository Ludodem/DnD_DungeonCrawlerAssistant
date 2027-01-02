import { describe, expect, it } from 'vitest';
import { lancerCombat } from '../src/moteur/combat';
import * as A from '../src/moteur/partie';
import { statistiques } from '../src/moteur/stats';
import type { Fait, Partie, Salle } from '../src/moteur/types';

function scene(): { p: Partie; s: Salle } {
  const p = A.nouvellePartie({ theme: 'saline', n: 4, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'COUPS' }, [{ nom: 'Korgun' }, { nom: 'Lyra' }]);
  const s = A.salleIci(p);
  lancerCombat(p, s, [{ type: 'saline.meute', n: 3 }]);
  return { p, s };
}
const degats = (p: Partie) => (p.journal ?? []).filter((f): f is Extract<Fait, { k: 'degats' }> => f.k === 'degats');

describe('les coups portés à un ennemi', () => {
  it("chaque coup a sa ligne sous la saisie, avec son auteur, jusqu'à la fin du tour du personnage", () => {
    const { p, s } = scene();
    const [a, b] = s.combat!.monstres;
    A.designer(p, 'j0');
    A.degats(p, a.id, 4, 'radiant');
    A.degats(p, a.id, 3, 'radiant');
    A.degats(p, b.id, 2, '');
    expect(A.coupsDuRound(p, a).frais.map((f) => [f.saisi, f.pj])).toEqual([[4, 'j0'], [3, 'j0']]);
    expect(A.coupsDuRound(p, b).frais).toHaveLength(1);
    // Un autre personnage prend la main : les lignes quittent la fiche, mais se rouvrent jusqu'à la fin du round.
    A.designer(p, 'j1');
    expect(A.coupsDuRound(p, a)).toMatchObject({ frais: [], ranges: [{ saisi: 4 }, { saisi: 3 }] });
    A.degats(p, a.id, 1, '');
    expect(A.coupsDuRound(p, a).frais.map((f) => f.pj)).toEqual(['j1']);
    A.roundSuivant(p);
    expect(A.coupsDuRound(p, a)).toEqual({ frais: [], ranges: [] });
    // Rien n'est perdu pour les statistiques.
    expect(degats(p)).toHaveLength(4);
  });

  it("la fin du tour d'un personnage, ou le tour d'un ennemi, range ses coups et efface le dernier message", () => {
    for (const fin of [(p: Partie) => A.tourPj(p, 'j0'), (p: Partie, autre: string) => A.tourMonstre(p, autre), (p: Partie) => A.prendreLaMain(p, 'j1')]) {
      const { p, s } = scene();
      A.fixerInitiatives(p, { j0: 30, j1: 1 });
      const [a, b] = s.combat!.monstres;
      A.designer(p, 'j0');
      A.degats(p, a.id, 4, '');
      expect(A.coupsDuRound(p, a).frais).toHaveLength(1);
      fin(p, b.id);
      expect(A.coupsDuRound(p, a).frais).toHaveLength(0);
      expect(A.coupsDuRound(p, a).ranges).toHaveLength(1);
      expect(a.msg).toBe('');
    }
  });

  it("effacer un coup rend à l'ennemi ce que ce coup lui avait ôté, et rien de plus", () => {
    const { p, s } = scene();
    const a = s.combat!.monstres[0];
    const plein = a.pv;
    A.designer(p, 'j0');
    A.degats(p, a.id, 4, '');
    A.degats(p, a.id, 3, '');
    const [premier, second] = A.coupsDuRound(p, a).frais;
    A.retirerCoup(p, premier.id!);
    expect(a.pv).toBe(plein - 3);
    expect(A.coupsDuRound(p, a).frais.map((f) => f.id)).toEqual([second.id]);
    expect(degats(p)).toHaveLength(1);
    A.retirerCoup(p, second.id!);
    expect(a.pv).toBe(plein);
    // Un coup déjà effacé ne se rend pas deux fois.
    A.retirerCoup(p, second.id!);
    expect(a.pv).toBe(plein);
  });

  it("effacer le coup fatal relève l'ennemi avec les PV qu'il avait avant, et retire la mort du journal", () => {
    const { p, s } = scene();
    const a = s.combat!.monstres[0];
    A.designer(p, 'j0');
    A.degats(p, a.id, 2, '');
    const avant = a.pv;
    A.degats(p, a.id, 999, '');
    expect(a.mort).toBe(true);
    expect(statistiques(p).persos.find((x) => x.id === 'j0')!.tues).toBe(1);
    const fatal = A.coupsDuRound(p, a).frais.find((f) => f.fatal)!;
    A.retirerCoup(p, fatal.id!);
    expect(a.mort).toBeFalsy();
    expect(a.pv).toBe(avant);
    expect((p.journal ?? []).some((f) => f.k === 'tue')).toBe(false);
    expect(statistiques(p).persos.find((x) => x.id === 'j0')!.tues).toBe(0);
  });

  it("réattribuer un coup déplace toute l'attaque, et la mise à mort avec, sans toucher aux PV", () => {
    const { p, s } = scene();
    const [a, b] = s.combat!.monstres;
    A.designer(p, 'j0');
    // Une zone sur deux ennemis : une seule attaque, dont un coup fatal.
    A.degats(p, a.id, 999, 'feu');
    A.degats(p, b.id, 5, 'feu', { suite: true });
    const pvB = b.pv;
    A.attribuerCoup(p, A.coupsDuRound(p, b).frais[0].id!, 'j1');
    expect(degats(p).map((f) => f.pj)).toEqual(['j1', 'j1']);
    expect((p.journal ?? []).find((f) => f.k === 'tue')).toMatchObject({ pj: 'j1' });
    expect(b.pv).toBe(pvB);
    const stats = statistiques(p).persos;
    expect(stats.find((x) => x.id === 'j1')!.tues).toBe(1);
    expect(stats.find((x) => x.id === 'j0')!.tues).toBe(0);
    // À personne : les dégâts restent comptés, sans auteur.
    A.attribuerCoup(p, A.coupsDuRound(p, b).frais[0].id!);
    expect(degats(p).every((f) => f.pj === undefined)).toBe(true);
  });

  it('une fois le combat clos, on ne relève plus personne', () => {
    const { p, s } = scene();
    A.designer(p, 'j0');
    for (const m of s.combat!.monstres) A.degats(p, m.id, 999, '');
    expect(s.combat!.fini).toBe(true);
    const n = degats(p).length;
    A.retirerCoup(p, degats(p)[0].id!);
    expect(degats(p)).toHaveLength(n);
    expect(s.combat!.monstres.every((m) => m.mort)).toBe(true);
  });

  it("chaque personnage retrouve son dernier type de dégâts", () => {
    const { p, s } = scene();
    const a = s.combat!.monstres[0];
    A.designer(p, 'j0');
    A.degats(p, a.id, 1, 'radiant');
    A.designer(p, 'j1');
    A.degats(p, a.id, 1, 'feu');
    // Un coup sans type ne fait pas oublier le sien.
    A.degats(p, a.id, 1, '');
    expect(p.persos!.slice(0, 2).map((x) => x.type)).toEqual(['radiant', 'feu']);
  });
});

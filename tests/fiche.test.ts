import { describe, expect, it } from 'vitest';
import { lancerCombat } from '../src/moteur/combat';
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

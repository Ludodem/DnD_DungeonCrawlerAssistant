import { describe, expect, it } from 'vitest';
import { DEFS, THEMES } from '../src/contenu';
import { attaqueDeBase, caDe, lancerCombat } from '../src/moteur/combat';
import * as A from '../src/moteur/partie';
import { lireNom } from '../src/moteur/sorts';
import type { Partie, Salle } from '../src/moteur/types';

function scene(type: string, niveau = 5): { p: Partie; s: Salle } {
  const p = A.nouvellePartie({ theme: type.split('.')[0], n: 4, niveau, difficulte: 'std', longueur: 'moyen', graine: 'REAC' });
  const s = p.salles[0];
  lancerCombat(p, s, [{ type, n: 1 }]);
  return { p, s };
}

describe("attaque d'opportunité", () => {
  it('tout monstre de mêlée en a une ; elle n\'est jamais un sort ni une attaque à distance', () => {
    for (const [type, def] of Object.entries(DEFS)) {
      const coup = attaqueDeBase(def, 5, 4);
      const chassis = type.split('.')[1];
      // Ceux qui se battent de loin n'en ont pas : on peut s'éloigner d'eux sans risque.
      if (['tireur', 'lanceur'].includes(chassis)) expect(coup, type).toBeNull();
      if (['essaim', 'lourd', 'meute', 'brute', 'boss', 'gardien', 'goule', 'capitaine', 'momie'].includes(chassis)) expect(coup, type).not.toBeNull();
      if (coup) {
        expect(lireNom(coup.nom).sort, type).toBeFalsy();
        expect(coup.note, type).not.toMatch(/à distance|portée \d/i);
      }
    }
  });

  it("dépense sa réaction, qui lui revient au début de son tour", () => {
    for (const theme of Object.keys(THEMES)) {
      const { p, s } = scene(`${theme}.lourd`);
      const m = s.combat!.monstres[0];
      A.opportunite(p, m.id);
      expect(m.reaction).toBe(true);
      expect(m.reac).toHaveLength(1);
      const coup = m.reac![0];
      expect(coup.k).toBe('atk');
      if (coup.k === 'atk') {
        expect(coup.degats).toBeGreaterThan(0);
        expect(coup.note).toContain("s'éloigne");
      }
      // Pas de seconde attaque dans le même round.
      A.opportunite(p, m.id);
      expect(m.reac![0]).toBe(coup);
      expect(m.msg).toContain('déjà utilisé');
      // Son tour arrive : la réaction revient, l'ancienne attaque s'efface.
      A.roundSuivant(p);
      A.tourMonstre(p, m.id);
      expect(m.reaction).toBe(false);
      expect(m.reac).toBeUndefined();
    }
  });

  it("un monstre sans attaque de corps à corps ne fait rien", () => {
    const { p, s } = scene('fort.tireur');
    const m = s.combat!.monstres[0];
    A.opportunite(p, m.id);
    expect(m.reaction).toBeFalsy();
    expect(m.reac).toBeUndefined();
  });

  it('la table peut noter une réaction dépensée, ou la rendre', () => {
    const { p, s } = scene('fort.lourd');
    const m = s.combat!.monstres[0];
    A.basculerReaction(p, m.id);
    expect(m.reaction).toBe(true);
    A.opportunite(p, m.id);
    expect(m.reac).toBeUndefined();
    A.basculerReaction(p, m.id);
    expect(m.reaction).toBe(false);
    A.opportunite(p, m.id);
    expect(m.reac).toHaveLength(1);
  });
});

describe('Bouclier', () => {
  const avecBouclier = Object.keys(DEFS).find((t) => DEFS[t].bouclier)!;

  it("est une réaction : il monte la CA de 5, et ne se relance pas dans le même round", () => {
    const { p, s } = scene(avecBouclier, 8);
    const m = s.combat!.monstres[0];
    const ca = caDe(p, m);
    A.touche(p, m.id, ca + 2);
    expect(m.reaction).toBe(true);
    expect(caDe(p, m)).toBe(ca + 5);
    expect(m.msg).toContain(`${ca + 5}`);
    // À son tour, le Bouclier tombe et la réaction revient.
    A.roundSuivant(p);
    A.tourMonstre(p, m.id);
    expect(caDe(p, m)).toBe(ca);
    expect(m.reaction).toBe(false);
  });

  it("ne se déclenche pas si la réaction est déjà dépensée, ni si le jet passerait quand même", () => {
    const a = scene(avecBouclier, 8);
    const m = a.s.combat!.monstres[0];
    const ca = caDe(a.p, m);
    A.basculerReaction(a.p, m.id);
    A.touche(a.p, m.id, ca + 2);
    expect(caDe(a.p, m)).toBe(ca);
    const b = scene(avecBouclier, 8);
    const n = b.s.combat!.monstres[0];
    A.touche(b.p, n.id, ca + 7);
    expect(n.reaction).toBeFalsy();
    expect(caDe(b.p, n)).toBe(ca);
  });
});

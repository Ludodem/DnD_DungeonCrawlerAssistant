import { describe, expect, it } from 'vitest';
import { DEFS } from '../src/contenu';
import { infligerDegats, jouerTour, lancerCombat, vivant } from '../src/moteur/combat';
import { clore, nouvellePartie, roundSuivant, salleIci } from '../src/moteur/partie';
import type { Partie, Salle } from '../src/moteur/types';

function scene(type: string, n = 1): { p: Partie; s: Salle } {
  const p = nouvellePartie({ theme: type.split('.')[0], n: 4, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'COMBAT' });
  const s = salleIci(p);
  lancerCombat(p, s, [{ type, n }]);
  return { p, s };
}

describe('combat', () => {
  it('chaque monstre sait jouer douze tours de suite, blessé ou non', () => {
    for (const type of Object.keys(DEFS)) {
      const { p, s } = scene(type);
      const m = s.combat!.monstres[0];
      for (let t = 0; t < 12; t++) {
        if (t === 6) m.pv = Math.floor(m.pvMax / 3);
        jouerTour(p, s, m);
        expect(m.dernier!.length).toBeGreaterThan(0);
        for (const l of m.dernier!) {
          if (l.k === 'atk') expect(l.degats).toBeGreaterThan(0);
          // Une sauvegarde inflige des dégâts ou impose un effet.
          if (l.k === 'save') expect(l.degats > 0 || l.echec.length > 0).toBe(true);
        }
      }
      expect(m.tour).toBe(12);
    }
  });

  it('applique résistances, points faibles et insensibilités, et la table les découvre', () => {
    const { p, s } = scene('saline.lourd');
    const m = s.combat!.monstres[0];
    m.pv = m.pvMax = 100;
    infligerDegats(p, s, m, 10, 'nécrotique');
    expect(m.pv).toBe(95);
    infligerDegats(p, s, m, 10, 'poison');
    expect(m.pv).toBe(95);
    infligerDegats(p, s, m, 10, '');
    expect(m.pv).toBe(85);
    expect(p.connu['saline.lourd']).toEqual({ nécrotique: 'res', poison: 'imm' });

    const r = scene('saline.essaim');
    const crabe = r.s.combat!.monstres[0];
    crabe.pv = crabe.pvMax = 100;
    infligerDegats(r.p, r.s, crabe, 10, 'contondant');
    expect(crabe.pv).toBe(80);
  });

  it('finit le combat quand le dernier ennemi tombe, et donne le butin une seule fois', () => {
    const { p, s } = scene('saline.meute', 2);
    s.butin = { or: 50, objet: null };
    for (const m of s.combat!.monstres) infligerDegats(p, s, m, 999, '');
    expect(s.combat!.fini).toBe(true);
    expect(s.combat!.monstres.some(vivant)).toBe(false);
    expect(p.or).toBe(50);
    clore(p);
    expect(p.or).toBe(50);
  });

  it('la table peut clore un combat à tout moment', () => {
    const { p, s } = scene('saline.brute', 2);
    clore(p);
    expect(s.combat!.fini).toBe(true);
    expect(s.faite).toBe(true);
  });

  it('le boss fait surgir des renforts qui attendent le round suivant', () => {
    const { p, s } = scene('saline.boss');
    const mere = s.combat!.monstres[0];
    jouerTour(p, s, mere);
    jouerTour(p, s, mere);
    const renforts = s.combat!.monstres.filter((m) => m.type === 'saline.essaim');
    expect(renforts.length).toBeGreaterThanOrEqual(2);
    expect(renforts.every((m) => m.joue >= 1)).toBe(true);
    roundSuivant(p);
    expect(renforts.every((m) => m.joue === 0)).toBe(true);
  });
});

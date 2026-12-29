import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { base, budgetXp, PALIER } from '../src/moteur/echelle';
import { composer, composerPatrouille, compositionBoss, pvNominaux } from '../src/moteur/generation';
import * as A from '../src/moteur/partie';
import type { Partie, Reglages } from '../src/moteur/types';
import { valeurType } from '../src/moteur/xp';

const reglages = (plus: Partial<Reglages> = {}): Reglages => ({ theme: 'fort', n: 4, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'CAL', ...plus });
const xpDe = (p: Partie, parts: { type: string; n: number }[], salle = p.salles[1]) => parts.reduce((a, x) => a + valeurType(p, x.type, pvNominaux(p, salle, x.type)).xp * x.n, 0);

/** L'XP moyen d'un combat (ordinaire ou surprenant), rapporté au budget modéré du groupe, et le plus grand nombre de pions vu. */
function mesure(plus: Partial<Reglages>): { ratio: number; pions: number } {
  let xp = 0;
  let combats = 0;
  let pions = 0;
  for (const theme of Object.keys(THEMES)) {
    for (let i = 0; i < 12; i++) {
      const p = A.nouvellePartie(reglages({ theme, graine: `Q${i}`, ...plus }));
      for (const s of p.salles.filter((x) => x.genre === 'combat')) {
        const parts = composer(p, s);
        xp += xpDe(p, parts, s);
        combats++;
        pions = Math.max(pions, parts.reduce((a, x) => a + x.n, 0));
      }
    }
  }
  return { ratio: xp / combats / budgetXp({ n: plus.n ?? 4, niveau: plus.niveau ?? 5, difficulte: 'std' }), pions };
}

describe('calibrage des combats sur les budgets du SRD', () => {
  it('reprend la table « XP Budget per Character »', () => {
    expect(budgetXp({ n: 1, niveau: 1, difficulte: 'doux' })).toBe(50);
    expect(budgetXp({ n: 4, niveau: 5, difficulte: 'std' })).toBe(3000);
    expect(budgetXp({ n: 4, niveau: 5, difficulte: 'rude' })).toBe(4400);
    expect(budgetXp({ n: 5, niveau: 10, difficulte: 'rude' })).toBe(15500);
  });

  it('Standard vise le budget modéré à tous les niveaux', () => {
    for (let niveau = 1; niveau <= 10; niveau++) {
      const { ratio, pions } = mesure({ niveau });
      expect(ratio, `niveau ${niveau}`).toBeGreaterThan(0.8);
      expect(ratio, `niveau ${niveau}`).toBeLessThan(1.15);
      // Jamais plus de trois pions de plus que de PJ.
      expect(pions).toBeLessThanOrEqual(7);
    }
  });

  it('Tranquille reste en dessous, Rude au-dessus, quel que soit le nombre de PJ', () => {
    for (const niveau of [1, 3, 5, 8, 10]) {
      const doux = mesure({ niveau, difficulte: 'doux' }).ratio;
      const rude = mesure({ niveau, difficulte: 'rude' }).ratio;
      expect(doux, `niveau ${niveau}`).toBeGreaterThan(0.45);
      expect(doux, `niveau ${niveau}`).toBeLessThan(0.8);
      expect(rude, `niveau ${niveau}`).toBeGreaterThan(1.1);
      expect(rude, `niveau ${niveau}`).toBeLessThan(1.9);
      const six = mesure({ niveau, n: 6 });
      expect(six.ratio, `six PJ, niveau ${niveau}`).toBeGreaterThan(0.75);
      expect(six.ratio, `six PJ, niveau ${niveau}`).toBeLessThan(1.15);
      expect(six.pions).toBeLessThanOrEqual(9);
    }
  });

  it('une patrouille reste légère à tous les niveaux', () => {
    for (const theme of Object.keys(THEMES)) {
      for (let niveau = 1; niveau <= 10; niveau++) {
        const p = A.nouvellePartie(reglages({ theme, niveau }));
        const parts = composerPatrouille(p);
        expect(parts.reduce((a, x) => a + x.n, 0)).toBeLessThanOrEqual(5);
        p.salles[1].echellePv = 1;
        expect(xpDe(p, parts), `${theme} niveau ${niveau}`).toBeLessThanOrEqual(0.6 * budgetXp(p.reglages));
      }
    }
  });

  it('le renfort du niveau 5 est pour les monstres ordinaires, pas pour le boss', () => {
    expect(base(4).pv).toBe(36);
    expect(base(5).pv).toBe(Math.round(43 * PALIER.pv));
    const p = A.nouvellePartie(reglages({ niveau: 5 }));
    const boss = compositionBoss(p)[0].type;
    // À un PV près : les PV de base sont arrondis.
    expect(Math.abs(pvNominaux(p, p.salles[1], boss) - 43 * 1.15 * 4)).toBeLessThan(2);
  });
});

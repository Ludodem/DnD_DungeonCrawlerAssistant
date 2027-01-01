import { describe, expect, it } from 'vitest';
import { GABARITS, THEMES } from '../src/contenu';
import { composer } from '../src/moteur/generation';
import { nouvellePartie } from '../src/moteur/partie';
import type { Reglages } from '../src/moteur/types';

const partie = (theme: string, longueur: Reglages['longueur'], graine: string, n = 6) => nouvellePartie({ theme, n, niveau: 5, difficulte: 'std', longueur, graine });

describe('la très grande salle', () => {
  it('chaque expédition en a une, et une seule : un combat ordinaire avec des tireurs', () => {
    for (const theme of Object.keys(THEMES)) {
      for (let g = 0; g < 40; g++) {
        const p = partie(theme, 'expedition', `VASTE${g}`);
        const grandes = p.salles.filter((s) => s.vaste);
        expect(grandes, `${theme} ${g}`).toHaveLength(1);
        const s = grandes[0];
        expect(s.genre).toBe('combat');
        expect(s.special).toBeUndefined();
        expect(s.id).not.toBe(0);
        expect(s.l).toBeGreaterThanOrEqual(15);
        expect(s.h).toBeGreaterThanOrEqual(11);
        expect(GABARITS[s.gabarit!].some(([chassis]) => chassis === 'tireur')).toBe(true);
        expect(composer(p, s).some((x) => x.type.endsWith('.tireur'))).toBe(true);
        const type = THEMES[theme].salles.find((x) => x.n === s.nom);
        expect(type?.petit, `${theme} ${g} ${s.nom}`).toBeFalsy();
        // Elle est la plus grande du donjon, et on y trouve de quoi s'abriter.
        for (const x of p.salles) if (x !== s) expect(x.l * x.h).toBeLessThan(s.l * s.h);
        expect(s.decors.filter((d) => d.t === 'abri' || d.t === 'obstacle').length).toBeGreaterThanOrEqual(4);
        // Les portes et les escaliers tombent bien dans la salle.
        for (const porte of Object.values(s.portes)) expect(porte!.pos).toBeLessThan(Math.max(s.l, s.h));
      }
    }
  });

  it("les donjons plus courts n'en ont pas", () => {
    for (const longueur of ['court', 'moyen', 'long'] as const) for (let g = 0; g < 10; g++) expect(partie('saline', longueur, `V${g}`).salles.some((s) => s.vaste)).toBe(false);
  });
});

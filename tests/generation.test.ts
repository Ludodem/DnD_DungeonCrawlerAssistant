import { describe, expect, it } from 'vitest';
import { DIRS, generer, TAILLES } from '../src/moteur/generation';
import type { Dir, Reglages } from '../src/moteur/types';

const reglages = (graine: string, longueur: Reglages['longueur']): Reglages => ({ n: 4, niveau: 5, difficulte: 'std', longueur, graine });

describe('génération du donjon', () => {
  it('redonne le même donjon pour la même graine', () => {
    expect(generer(reglages('SEL-1234', 'moyen'))).toEqual(generer(reglages('sel-1234', 'moyen')));
    expect(generer(reglages('SEL-1234', 'moyen'))).not.toEqual(generer(reglages('SEL-1235', 'moyen')));
  });

  it('produit des donjons complets et cohérents sur beaucoup de graines', () => {
    for (const longueur of ['court', 'moyen', 'long'] as const) {
      for (let i = 0; i < 200; i++) {
        const salles = generer(reglages(`T${i}`, longueur));
        expect(salles).toHaveLength(TAILLES[longueur]);
        expect(salles[0].genre).toBe('entree');
        expect(salles.filter((s) => s.genre === 'boss')).toHaveLength(1);
        expect(salles.filter((s) => s.genre === 'combat').length).toBeGreaterThanOrEqual(2);

        // Toutes les salles sont atteignables depuis l'entrée.
        const vues = new Set([0]);
        const file = [0];
        while (file.length) for (const p of Object.values(salles[file.shift()!].portes)) if (!vues.has(p.vers)) (vues.add(p.vers), file.push(p.vers));
        expect(vues.size).toBe(salles.length);

        for (const s of salles) {
          expect(s.nom).not.toBe('');
          if (s.genre === 'combat') expect(s.gabarit).toBeTruthy();
          for (const k of Object.keys(s.portes) as Dir[]) {
            const p = s.portes[k]!;
            const mur = k === 'N' || k === 'S' ? s.l : s.h;
            expect(p.pos).toBeGreaterThanOrEqual(1);
            expect(p.pos).toBeLessThanOrEqual(mur - 2);
            // Une porte a toujours son retour, avec le même verrou.
            const retour = salles[p.vers].portes[DIRS[k].o];
            expect(retour?.vers).toBe(s.id);
            expect(retour?.verrou).toBe(p.verrou);
          }
          for (const d of s.decors) expect(d.x >= 0 && d.y >= 0 && d.x < s.l && d.y < s.h).toBe(true);
        }
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { SORTIES } from '../src/moteur/generation';
import * as A from '../src/moteur/partie';
import type { Dir, Partie, Reglages, Salle } from '../src/moteur/types';

const partie = (theme: string, longueur: Reglages['longueur'], g: number | string): Partie => A.nouvellePartie({ theme, n: 5, niveau: 5, difficulte: 'std', longueur, graine: `SECRET${g}` });
const secretes = (p: Partie): Salle[] => p.salles.filter((s) => Object.values(s.portes).some((q) => q!.secret) && Object.keys(s.portes).length === 1);
/** Les salles qu'on atteint depuis l'entrée sans jamais trouver un passage dérobé. */
function sansSecret(p: Partie): Set<number> {
  const vues = new Set([0]);
  const file = [p.salles[0]];
  while (file.length) for (const q of Object.values(file.shift()!.portes)) if (!A.cachee(q) && !vues.has(q!.vers)) (vues.add(q!.vers), file.push(p.salles[q!.vers]));
  return vues;
}
/** Une partie qui a un passage dérobé, le groupe dans la salle qui le cache. */
function devantUnPassage(): { p: Partie; s: Salle; k: Dir; bonus: Salle } {
  for (let g = 0; g < 50; g++) {
    const p = partie('temple', 'expedition', g);
    const bonus = secretes(p)[0];
    if (!bonus) continue;
    const s = p.salles[Object.values(bonus.portes)[0]!.vers];
    for (const x of p.salles) x.exploree = false;
    p.ici = s.id;
    s.exploree = true;
    if (s.combat) s.combat.fini = true;
    return { p, s, k: SORTIES.find((d) => s.portes[d]?.vers === bonus.id)!, bonus };
  }
  throw new Error('aucun passage dérobé');
}

describe('passages dérobés', () => {
  it("une expédition en cache un ou deux, une partie longue un au plus, les autres aucun ; jamais sur le chemin du cœur", () => {
    for (const theme of Object.keys(THEMES)) {
      let avec = 0;
      for (let g = 0; g < 60; g++) {
        const p = partie(theme, 'expedition', g);
        const S = secretes(p);
        expect(S.length, `${theme} ${g}`).toBeLessThanOrEqual(2);
        if (S.length) avec++;
        const atteintes = sansSecret(p);
        // Tout le reste du donjon, le cœur compris, s'atteint sans rien trouver.
        expect(atteintes.size).toBe(p.salles.length - S.length);
        expect(atteintes.has(p.salles.find((s) => s.genre === 'boss')!.id)).toBe(true);
        for (const s of S) {
          const [k, porte] = Object.entries(s.portes)[0] as [Dir, NonNullable<Salle['portes'][Dir]>];
          const devant = p.salles[porte.vers];
          // Une salle en cul-de-sac, avec quelque chose dedans, derrière un mur et non un escalier, ailleurs qu'à l'entrée.
          expect(['entree', 'boss', 'vide']).not.toContain(s.genre);
          expect(k === 'H' || k === 'B').toBe(false);
          expect(devant.id).not.toBe(0);
          expect(porte.verrou).toBe(false);
          expect(porte.dd).toBeGreaterThanOrEqual(13);
          // La porte est dérobée des deux côtés.
          expect(Object.values(devant.portes).find((q) => q!.vers === s.id)!.secret).toBe(true);
        }
        expect(S.filter((s) => s.piece).length).toBeLessThanOrEqual(1);
        expect(secretes(partie(theme, 'long', g)).length).toBeLessThanOrEqual(1);
        expect(secretes(partie(theme, 'moyen', g))).toHaveLength(0);
      }
      expect(avec, theme).toBeGreaterThan(40);
    }
  });

  it("tant qu'il n'est pas trouvé, on ne peut ni le prendre, ni le voir sur un tracé, et aucune patrouille n'en sort", () => {
    const { p, s, k, bonus } = devantUnPassage();
    expect(A.passagesCaches(s)).toEqual([k]);
    A.aller(p, k);
    expect(p.ici).toBe(s.id);
    p.plan = true;
    expect(A.salleDevinee(p, bonus)).toBe(false);
    expect(A.salleDevinee(p, s)).toBe(true);
    for (let i = 0; i < 40; i++) {
      const q = structuredClone(p);
      A.repos(q, undefined, 1);
      const f = q.salles[s.id].combat;
      if (f && !f.fini) expect(q.annonce).not.toContain(k === 'N' ? 'porte nord' : k === 'S' ? 'porte sud' : k === 'E' ? 'porte est' : 'porte ouest');
    }
  });

  it('une fouille réussie le révèle des deux côtés ; ratée, il reste caché ; un 20 naturel le trouve toujours', () => {
    const dd = (x: { s: Salle; k: Dir }) => x.s.portes[x.k]!.dd!;
    const rate = devantUnPassage();
    A.fouiller(rate.p, dd(rate) - 1, 6);
    expect(A.passagesCaches(rate.s)).toHaveLength(1);
    const reussi = devantUnPassage();
    A.fouiller(reussi.p, dd(reussi), 6);
    expect(A.passagesCaches(reussi.s)).toHaveLength(0);
    expect(Object.values(reussi.bonus.portes)[0]!.trouvee).toBe(true);
    A.aller(reussi.p, reussi.k);
    expect(reussi.p.ici).toBe(reussi.bonus.id);
    // Dans la salle cachée, fouiller ne « découvre » pas le passage par lequel on vient d'entrer.
    expect(reussi.s.passages).toEqual([reussi.k]);
    if (reussi.bonus.combat) reussi.bonus.combat.fini = true;
    A.fouiller(reussi.p, 30, 6);
    expect(reussi.bonus.passages).toBeUndefined();
    const vingt = devantUnPassage();
    A.fouiller(vingt.p, 0, 6, true);
    expect(A.passagesCaches(vingt.s)).toHaveLength(0);
    // L'arbitre peut toujours le révéler : l'outil ne bloque pas.
    const arbitre = devantUnPassage();
    A.revelerPassage(arbitre.p, arbitre.k);
    expect(A.passagesCaches(arbitre.s)).toHaveLength(0);
  });
});

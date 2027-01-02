import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { casesDuPion, empreinte, lancerCombat } from '../src/moteur/combat';
import { casesDe } from '../src/moteur/decor';
import { caseDePorte, composer, PLANS, SORTIES, zoneEn } from '../src/moteur/generation';
import * as A from '../src/moteur/partie';
import type { Dir, Partie, Salle } from '../src/moteur/types';

const cle = (x: number, y: number) => `${x},${y}`;
/** Le pion peut-il aller de sa place jusqu'à la porte, bloc entier, sans traverser de décor dur ? */
function rejointLaPorte(s: Salle, pos: [number, number], n: number, porte: [number, number]): boolean {
  const murs = new Set<string>();
  for (const d of s.decors) if (d.t !== 'difficile') for (const [x, y] of casesDe(d)) murs.add(cle(x, y));
  const passe = (x: number, y: number) => {
    if (x < 0 || y < 0 || x + n > s.l || y + n > s.h) return false;
    for (let dx = 0; dx < n; dx++) for (let dy = 0; dy < n; dy++) if (murs.has(cle(x + dx, y + dy))) return false;
    return true;
  };
  const vues = new Set([cle(...pos)]);
  const file = [pos];
  while (file.length) {
    const [x, y] = file.shift()!;
    const dx = Math.max(0, x - porte[0], porte[0] - (x + n - 1));
    const dy = Math.max(0, y - porte[1], porte[1] - (y + n - 1));
    if (Math.max(dx, dy) <= 1) return true;
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as [number, number][]) if (!vues.has(cle(a, b)) && passe(a, b)) (vues.add(cle(a, b)), file.push([a, b]));
  }
  return false;
}

describe('les pions sur le plan', () => {
  it("un grand ennemi occupe toutes ses cases, aucun pion n'en chevauche un autre ni un meuble, et chacun peut rejoindre la porte", () => {
    let grands = 0;
    let faufiles = 0;
    for (const theme of Object.keys(THEMES)) {
      for (let g = 0; g < 12; g++) {
        const p: Partie = A.nouvellePartie({ theme, n: 6, niveau: 5, difficulte: 'std', longueur: 'expedition', graine: `PION${g}` });
        for (const s of p.salles.filter((x) => x.genre === 'combat' || x.genre === 'boss')) {
          const dir = SORTIES.find((k) => s.portes[k] && k !== 'H' && k !== 'B') as Dir | undefined;
          if (!dir) continue;
          p.ici = s.id;
          p.depuis = dir;
          lancerCombat(p, s, composer(p, s));
          const porte = caseDePorte(s, dir, s.portes[dir]!.pos);
          const prises = new Set<string>();
          const durs = new Set<string>();
          for (const d of s.decors) if (d.t !== 'difficile') for (const [x, y] of casesDe(d)) durs.add(cle(x, y));
          for (const m of s.combat!.monstres) {
            const n = empreinte(m.type);
            const ou = `${theme} ${g} salle ${s.id} ${m.label} (${n}×${n}) plan ${s.plan}`;
            expect(m.pos, ou).toBeTruthy();
            const cases = casesDuPion(m);
            expect(cases, ou).toHaveLength(n * n);
            if (n > 1) grands++;
            for (const [x, y] of cases) {
              expect(x >= 0 && y >= 0 && x < s.l && y < s.h, ou).toBe(true);
              expect(durs.has(cle(x, y)), ou).toBe(false);
              expect(prises.has(cle(x, y)), ou).toBe(false);
              prises.add(cle(x, y));
            }
            // Un grand pion tient sur un seul niveau.
            if (n > 1) expect(new Set(cases.map(([x, y]) => zoneEn(s.zones, x, y)?.t ?? '')).size, ou).toBe(1);
            // De front si la salle le permet ; sinon en se faufilant, comme la règle l'y autorise : une de ses cases se rejoint à pied.
            const deFront = rejointLaPorte(s, m.pos!, n, porte);
            if (n > 1 && !deFront) faufiles++;
            expect(deFront || cases.some((c) => rejointLaPorte(s, c, 1, porte)), ou).toBe(true);
          }
          delete s.combat;
        }
      }
    }
    expect(grands).toBeGreaterThan(30);
    // Se faufiler reste l'exception.
    expect(faufiles / grands).toBeLessThan(0.05);
  });
});

describe('les plans travaillés', () => {
  it("vont aux salles où l'on se bat : ailleurs, le plan reste simple", () => {
    for (const theme of Object.keys(THEMES)) {
      let travaillesAilleurs = 0;
      let travaillesAuCombat = 0;
      for (let g = 0; g < 40; g++) {
        const p = A.nouvellePartie({ theme, n: 5, niveau: 5, difficulte: 'std', longueur: 'expedition', graine: `PLAN${g}` });
        for (const s of p.salles) {
          if (s.genre === 'entree' || s.genre === 'boss') continue;
          const relief = PLANS[s.plan] ?? 0;
          if (s.genre === 'combat') travaillesAuCombat += relief >= 2 ? 1 : 0;
          else travaillesAilleurs += relief >= 2 ? 1 : 0;
        }
      }
      expect(travaillesAuCombat, theme).toBeGreaterThan(40);
      expect(travaillesAilleurs, theme).toBeLessThanOrEqual(4);
    }
  });
});

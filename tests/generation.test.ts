import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { DIRS, generer, PLANS, praticable, TAILLES, zoneEn } from '../src/moteur/generation';
import type { Dir, Reglages, Salle } from '../src/moteur/types';

const reglages = (theme: string, graine: string, longueur: Reglages['longueur']): Reglages => ({ theme, n: 4, niveau: 5, difficulte: 'std', longueur, graine });
const THEMES_IDS = Object.keys(THEMES);
const LONGUEURS = ['court', 'moyen', 'long'] as const;

function casesDesPortes(s: Salle): [number, number][] {
  const en = (k: Dir, pos: number): [number, number] => (k === 'N' ? [pos, 0] : k === 'S' ? [pos, s.h - 1] : k === 'O' ? [0, pos] : [s.l - 1, pos]);
  const cases = (Object.keys(s.portes) as Dir[]).map((k) => en(k, s.portes[k]!.pos));
  if (s.entree) cases.push(en(s.entree.dir, s.entree.pos));
  return cases;
}

describe('génération du donjon', () => {
  it('propose quatre thèmes, chacun complet', () => {
    expect(THEMES_IDS).toHaveLength(4);
    for (const t of Object.values(THEMES)) {
      expect(t.salles.length).toBeGreaterThanOrEqual(8);
      expect(Object.keys(t.defs).sort()).toEqual(['boss', 'brute', 'essaim', 'gardien', 'lanceur', 'leurre', 'lourd', 'meute', 'tireur']);
      expect(Object.keys(t.pieges)).toHaveLength(3);
      // Chaque relief, de la salle nue à la salle très construite, a au moins deux types de salle qui l'acceptent.
      for (const relief of [0, 1, 2, 3]) expect(t.salles.filter((s) => s.plans.some((pl) => PLANS[pl] === relief)).length).toBeGreaterThanOrEqual(2);
      for (const s of t.salles) for (const pl of s.plans) expect(PLANS[pl]).toBeDefined();
      expect(PLANS[t.coeur.plan]).toBeDefined();
      // Les indices donnés par les rencontres désignent une vraie faiblesse.
      expect(t.defs[t.rescape.indice.chassis].vul).toContain(t.rescape.indice.degats);
      expect(t.defs[t.gardien.indice.chassis].vul).toContain(t.gardien.indice.degats);
    }
  });

  it('redonne le même donjon pour la même graine, et un autre pour un autre thème', () => {
    expect(generer(reglages('fort', 'SEL-1234', 'moyen'))).toEqual(generer(reglages('fort', 'sel-1234', 'moyen')));
    expect(generer(reglages('fort', 'SEL-1234', 'moyen'))).not.toEqual(generer(reglages('fort', 'SEL-1235', 'moyen')));
    expect(generer(reglages('fort', 'SEL-1234', 'moyen'))).not.toEqual(generer(reglages('tour', 'SEL-1234', 'moyen')));
  });

  it('produit des donjons complets et cohérents, dans tous les thèmes', () => {
    for (const theme of THEMES_IDS) {
      for (const longueur of LONGUEURS) {
        for (let i = 0; i < 120; i++) {
          const salles = generer(reglages(theme, `T${i}`, longueur));
          expect(salles).toHaveLength(TAILLES[longueur]);
          expect(salles[0].genre).toBe('entree');
          expect(salles.filter((s) => s.genre === 'boss')).toHaveLength(1);
          expect(salles.filter((s) => s.genre === 'combat').length).toBeGreaterThanOrEqual(2);
          // Pas deux salles du même nom dans un donjon.
          expect(new Set(salles.map((s) => s.nom)).size).toBe(salles.length);

          const vues = new Set([0]);
          const file = [0];
          while (file.length) for (const p of Object.values(salles[file.shift()!].portes)) if (!vues.has(p.vers)) (vues.add(p.vers), file.push(p.vers));
          expect(vues.size).toBe(salles.length);

          for (const s of salles) {
            expect(s.texte.length).toBeGreaterThan(40);
            if (s.genre === 'combat') expect(s.gabarit).toBeTruthy();
            for (const k of Object.keys(s.portes) as Dir[]) {
              const p = s.portes[k]!;
              const mur = k === 'N' || k === 'S' ? s.l : s.h;
              expect(p.pos).toBeGreaterThanOrEqual(1);
              expect(p.pos).toBeLessThanOrEqual(mur - 2);
              const retour = salles[p.vers].portes[DIRS[k].o];
              expect(retour?.vers).toBe(s.id);
              expect(retour?.verrou).toBe(p.verrou);
            }
          }
        }
      }
    }
  });
});

describe('plans de salle', () => {
  const tous: Salle[] = [];
  for (const theme of THEMES_IDS) for (const longueur of LONGUEURS) for (let i = 0; i < 120; i++) tous.push(...generer(reglages(theme, `P${i}`, longueur)));

  it('on circule partout à pied, et rien ne gêne les portes', () => {
    for (const s of tous) {
      expect(praticable(s, s.decors, s.zones)).toBe(true);
      expect(s.relief).toBe(PLANS[s.plan]);
      const portes = casesDesPortes(s);
      const occupees = new Set<string>();
      for (const d of s.decors) {
        expect(d.x >= 0 && d.y >= 0 && d.x < s.l && d.y < s.h).toBe(true);
        expect(occupees.has(`${d.x},${d.y}`)).toBe(false);
        occupees.add(`${d.x},${d.y}`);
        for (const [px, py] of portes) expect(Math.max(Math.abs(px - d.x), Math.abs(py - d.y))).toBeGreaterThan(1);
      }
      for (const z of s.zones) {
        expect(z.x >= 0 && z.y >= 0 && z.x + z.l <= s.l && z.y + z.h <= s.h).toBe(true);
        expect(z.l * z.h).toBeGreaterThanOrEqual(6);
        expect([1.5, 3]).toContain(z.hauteur);
        expect(z.nom).toBeTruthy();
        // Une zone à 3 m a toujours son escalier, dans la zone ; une porte n'ouvre jamais sur une zone.
        expect(z.escaliers.length > 0).toBe(z.hauteur === 3);
        for (const [x, y] of z.escaliers) expect(zoneEn([z], x, y)).toBe(z);
        for (const [px, py] of portes) expect(zoneEn([z], px, py)).toBeUndefined();
      }
    }
  });

  it("dose le relief : surtout des salles simples, une ou deux marquantes, jamais l'entrée", () => {
    for (const theme of THEMES_IDS) {
      for (const longueur of LONGUEURS) {
        let simples = 0;
        let marquantes = 0;
        let total = 0;
        for (let i = 0; i < 120; i++) {
          const salles = generer(reglages(theme, `D${i}`, longueur));
          expect(salles[0].relief).toBe(0);
          const autres = salles.filter((s) => s.genre !== 'entree' && s.genre !== 'boss');
          const fortes = autres.filter((s) => s.relief >= 2).length;
          // Jamais plus de deux salles construites hors du cœur, et toujours au moins une salle simple.
          expect(fortes).toBeLessThanOrEqual(2);
          expect(autres.some((s) => s.relief === 0)).toBe(true);
          simples += autres.filter((s) => s.relief <= 1).length;
          marquantes += fortes;
          total += autres.length;
        }
        // En moyenne : plus de la moitié de salles simples, et presque toujours une salle marquante par donjon.
        expect(simples / total).toBeGreaterThan(0.55);
        expect(marquantes / 120).toBeGreaterThan(0.8);
      }
    }
  });

  it('utilise tous les plans et tous les éléments de décor', () => {
    const plans = new Set(tous.map((s) => s.plan));
    for (const plan of Object.keys(PLANS)) expect(plans.has(plan)).toBe(true);
    const decors = new Set(tous.flatMap((s) => s.decors.map((d) => d.t)));
    expect([...decors].sort()).toEqual(['abri', 'danger', 'difficile', 'obstacle']);
    expect(tous.some((s) => s.zones.some((z) => z.t === 'haut'))).toBe(true);
    expect(tous.some((s) => s.zones.some((z) => z.t === 'bas'))).toBe(true);
  });
});

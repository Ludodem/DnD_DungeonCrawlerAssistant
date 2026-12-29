import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { decrireCase, elements, nomDeCase } from '../src/lib/legende';
import { lancerCombat, vivant } from '../src/moteur/combat';
import { caseDePorte } from '../src/moteur/generation';
import * as A from '../src/moteur/partie';
import type { Dir, Partie } from '../src/moteur/types';

const partie = (theme: string, graine: string): Partie => A.nouvellePartie({ theme, n: 4, niveau: 5, difficulte: 'std', longueur: 'long', graine });

describe("ce qu'il y a sur une case du plan", () => {
  it('nomme les cases comme le plan : colonne en lettre, rangée en chiffre', () => {
    expect(nomDeCase(0, 0)).toBe('A1');
    expect(nomDeCase(2, 4)).toBe('C5');
  });

  it("dit la même règle que la légende pour chaque décor et chaque zone, dans tous les thèmes", () => {
    let decors = 0;
    let zones = 0;
    for (const theme of Object.keys(THEMES)) {
      for (let i = 0; i < 15; i++) {
        const p = partie(theme, `PL${i}`);
        for (const s of p.salles) {
          const legende = elements(p, s);
          for (const d of s.decors) {
            const regle = legende.find((e) => e.cle === d.t)!.regle;
            expect(decrireCase(p, s, d.x, d.y).lignes.join(' ')).toContain(regle);
            decors++;
          }
          for (const z of s.zones) {
            const texte = decrireCase(p, s, z.x, z.y).lignes.join(' ');
            expect(texte).toContain(legende.find((e) => e.cle === z.t)!.regle);
            expect(texte).toContain(z.t === 'haut' ? 'surélevé' : 'en contrebas');
            for (const [x, y] of z.escaliers) expect(decrireCase(p, s, x, y).lignes.join(' ')).toContain('Escalier');
            zones++;
          }
        }
      }
    }
    expect(decors).toBeGreaterThan(100);
    expect(zones).toBeGreaterThan(20);
  });

  it('dit où mène une porte, selon ce que le groupe en sait', () => {
    const p = partie('fort', 'PORTE');
    const s = p.salles[0];
    const [dir] = Object.keys(s.portes) as Dir[];
    const porte = s.portes[dir]!;
    const [x, y] = caseDePorte(s, dir, porte.pos);
    porte.verrou = false;
    expect(decrireCase(p, s, x, y).lignes.join(' ')).toContain("vous ne savez pas encore où elle mène");
    p.salles[porte.vers].exploree = true;
    expect(decrireCase(p, s, x, y).lignes.join(' ')).toContain(p.salles[porte.vers].nom);
    porte.verrou = true;
    expect(decrireCase(p, s, x, y).lignes.join(' ')).toContain('verrouillée');
    // L'entrée du donjon est sur le plan de la première salle.
    const [ex, ey] = caseDePorte(s, s.entree!.dir, s.entree!.pos);
    expect(decrireCase(p, s, ex, ey).lignes.join(' ')).toContain("entrée du donjon");
  });

  it('montre les pions au premier round seulement, et un sol nu ailleurs', () => {
    const p = partie('fort', 'PION');
    const s = p.salles[0];
    s.decors = [];
    s.zones = [];
    lancerCombat(p, s, [{ type: 'fort.lourd', n: 2 }]);
    const m = s.combat!.monstres[0];
    expect(decrireCase(p, s, m.pos![0], m.pos![1]).lignes[0]).toContain(m.label);
    A.roundSuivant(p);
    expect(decrireCase(p, s, m.pos![0], m.pos![1]).lignes.join(' ')).not.toContain(m.label);
    const libre = [1, 1] as const;
    expect(decrireCase(p, s, libre[0], libre[1])).toEqual({ titre: 'Case B2', lignes: ['Sol dégagé : rien de particulier.'] });
  });
});

describe('ranger un combat fini', () => {
  it("ne se range qu'une fois fini, se rouvre, et une patrouille le remet en avant", () => {
    const p = partie('fort', 'RANGE');
    const s = p.salles[0];
    lancerCombat(p, s, [{ type: 'fort.essaim', n: 1 }]);
    A.rangerCombat(p);
    expect(s.combat!.range).toBeFalsy();
    A.degats(p, s.combat!.monstres[0].id, 999, '');
    expect(s.combat!.fini).toBe(true);
    A.rangerCombat(p);
    expect(s.combat!.range).toBe(true);
    A.rangerCombat(p);
    expect(s.combat!.range).toBe(false);
    A.rangerCombat(p);
    A.fouiller(p, 1, 1);
    expect(s.combat!.fini).toBe(false);
    expect(s.combat!.range).toBeUndefined();
    expect(s.combat!.monstres.some(vivant)).toBe(true);
  });
});

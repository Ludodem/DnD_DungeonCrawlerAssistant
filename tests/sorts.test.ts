import { describe, expect, it } from 'vitest';
import { DEFS, THEMES } from '../src/contenu';
import { rangDeSort, TRADITIONS } from '../src/contenu/traditions';
import { jouerTour, lancerCombat } from '../src/moteur/combat';
import { lancer, moyenne } from '../src/moteur/echelle';
import * as A from '../src/moteur/partie';
import { anglais, bilingue, lireNom, sort } from '../src/moteur/sorts';
import type { Ligne, Partie, Salle } from '../src/moteur/types';

function scene(type: string, niveau: number): { p: Partie; s: Salle } {
  const p = A.nouvellePartie({ theme: type.split('.')[0], n: 4, niveau, difficulte: 'std', longueur: 'moyen', graine: 'SORTS' });
  const s = A.salleIci(p);
  lancerCombat(p, s, [{ type, n: 1 }]);
  return { p, s };
}
/** Les actions (attaques et sauvegardes) de douze tours d'un monstre. */
function actions(type: string, niveau: number): Extract<Ligne, { k: 'atk' | 'save' }>[] {
  const { p, s } = scene(type, niveau);
  const m = s.combat!.monstres[0];
  const out: Extract<Ligne, { k: 'atk' | 'save' }>[] = [];
  for (let t = 0; t < 12; t++) {
    jouerTour(p, s, m);
    for (const l of m.dernier!) if (l.k === 'atk' || l.k === 'save') out.push(l);
  }
  return out;
}

describe('sort ou capacité', () => {
  it('le marquage est invisible dans le nom affiché', () => {
    expect(lireNom(sort('Boule de feu'))).toEqual({ nom: 'Boule de feu', sort: true, en: 'Fireball' });
    expect(lireNom('Morsure')).toEqual({ nom: 'Morsure', sort: false });
    for (const type of Object.keys(DEFS)) for (const l of actions(type, 6)) expect(l.nom).not.toContain('§');
  });

  it('les monstres inventés qui ne sont pas des lanceurs n\'ont aucun sort', () => {
    for (const theme of Object.values(THEMES)) {
      for (const chassis of Object.keys(theme.defs).filter((c) => c !== 'lanceur')) {
        for (const l of actions(`${theme.id}.${chassis}`, 6)) expect(l.sort).toBeFalsy();
      }
    }
  });

  it('les dés à plusieurs termes se lancent et se moyennent', () => {
    expect(moyenne('8d6')).toBe(28);
    expect(moyenne('2d10+4d6')).toBe(25);
    expect(moyenne('1d8+2')).toBe(6.5);
    for (let i = 0; i < 100; i++) {
      const d = lancer('2d10+4d6').total;
      expect(d).toBeGreaterThanOrEqual(6);
      expect(d).toBeLessThanOrEqual(44);
    }
  });
});

describe('noms anglais des sorts', () => {
  it('retrouve le nom anglais, même quand le nom français est suivi d\'une précision', () => {
    expect(anglais('Injonction : « À genoux ! »')).toBe('Command');
    expect(anglais('Arme spirituelle, action bonus')).toBe('Spiritual Weapon');
    expect(anglais('Morsure')).toBeUndefined();
    expect(bilingue('Lenteur')).toBe('Lenteur (Slow)');
    expect(bilingue('Confusion')).toBe('Confusion');
    expect(bilingue('Chant envoûtant')).toBe('Chant envoûtant');
  });

  it('tout sort affiché a son nom anglais, et aucune capacité n\'en reçoit', () => {
    for (const type of Object.keys(DEFS)) {
      for (const niveau of [1, 4, 6, 9]) {
        for (const l of actions(type, niveau)) {
          if (l.sort) expect(l.en, `${l.nom}`).toBeTruthy();
          else expect(l.en).toBeUndefined();
        }
      }
    }
  });
});

describe('lanceurs de sorts inventés', () => {
  it("le niveau d'emplacement suit le niveau du groupe", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(rangDeSort)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 4, 4]);
    for (const t of Object.values(TRADITIONS)) for (const rang of [1, 2, 3, 4]) expect(t.controle[rang] && t.degats[rang]).toBeTruthy();
  });

  it('chaque thème a le sien, avec une tradition connue', () => {
    for (const theme of Object.values(THEMES)) expect(theme.defs.lanceur).toBeDefined();
  });

  it('ne font que lancer des sorts, à tous les niveaux', () => {
    for (const theme of Object.keys(THEMES)) {
      for (let niveau = 1; niveau <= 10; niveau++) {
        const lignes = actions(`${theme}.lanceur`, niveau);
        expect(lignes.length).toBeGreaterThanOrEqual(12);
        for (const l of lignes) expect(l.sort).toBe(true);
      }
    }
  });

  it('leurs sorts changent avec le niveau, et les plus gros restent hors de portée des bas niveaux', () => {
    for (const theme of Object.keys(THEMES)) {
      const noms = (niveau: number) => new Set(actions(`${theme}.lanceur`, niveau).map((l) => l.nom));
      const bas = noms(1);
      const haut = noms(8);
      expect([...haut].some((n) => !bas.has(n))).toBe(true);
      // Les dégâts du plus gros sort montent avec le niveau d'emplacement.
      const pic = (niveau: number) => Math.max(...Array.from({ length: 6 }, () => Math.max(...actions(`${theme}.lanceur`, niveau).map((l) => l.degats))));
      expect(pic(8)).toBeGreaterThan(pic(1));
    }
  });

  it('se concentrent sur leur sort de contrôle quand il le demande, et dépensent leurs sorts', () => {
    const { p, s } = scene('fort.lanceur', 6);
    const m = s.combat!.monstres[0];
    jouerTour(p, s, m);
    expect(m.conc).toBe('Lenteur');
    for (let t = 0; t < 11; t++) jouerTour(p, s, m);
    expect(m.mem?.degats).toBe(3);
    expect(m.mem?.controle).toBeLessThanOrEqual(2);
  });

  it('ont une valeur en XP qui tient compte de leurs sorts', () => {
    const { s } = scene('fort.lanceur', 6);
    // Aussi fragile qu'un tireur, mais ses sorts pèsent plus lourd que des flèches.
    const tireur = scene('fort.tireur', 6).s.combat!.monstres[0];
    expect(s.combat!.monstres[0].xp!).toBeGreaterThanOrEqual(tireur.xp!);
  });
});

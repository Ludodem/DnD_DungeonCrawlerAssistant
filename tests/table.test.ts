import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { typographier } from '../src/lib/typo';
import { decrireCase } from '../src/lib/legende';
import { lancerCombat } from '../src/moteur/combat';
import { casesDe, couvre, estMobile, gabaritDe, peutAller } from '../src/moteur/decor';
import { lancer, lancerDegats } from '../src/moteur/echelle';
import * as A from '../src/moteur/partie';
import type { Ligne, Partie, Salle } from '../src/moteur/types';

function partie(theme = 'fort', graine = 'TABLE', longueur: 'moyen' | 'long' = 'moyen'): Partie {
  return A.nouvellePartie({ theme, n: 3, niveau: 5, difficulte: 'std', longueur, graine }, [{ nom: 'Korgun' }, { nom: 'Mira' }, { nom: 'Tob' }]);
}

describe('coup critique, règle de la table', () => {
  it('ajoute le maximum de chaque dé aux dégâts normaux', () => {
    // 1d8 + 3 + 1d4 : le critique ajoute 8 + 4.
    for (let i = 0; i < 50; i++) expect(lancer('1d8+3+1d4').extra).toBe(12);
    expect(lancer('2d6+4').extra).toBe(12);
    expect(lancer('5').extra).toBe(0);
    // Les monstres inventés lancent des d6 : six par dé.
    for (const moyenne of [4, 11, 25]) expect(lancerDegats(moyenne).extra % 6).toBe(0);
    expect(lancerDegats(11).extra).toBeGreaterThanOrEqual(6);
  });

  it('sur un 20 naturel, le premier appui note le critique, le second le coup simple', () => {
    const p = partie();
    const s = p.salles[0];
    lancerCombat(p, s, [{ type: 'fort.lourd', n: 1 }]);
    const m = s.combat!.monstres[0];
    const coup = (d1: number): Ligne => ({ k: 'atk', nom: 'Coup', d1, d2: 9, bonus: 5, degats: 8, critique: 20, type: 'tranchant', note: '' });
    m.dernier = [coup(20), coup(12)];
    A.pjTouche(p, m.id, false, 0, 'j0');
    expect(A.toucheNotee(p, m, false, 0, 'j0')).toEqual({ cran: 2, montant: 20 });
    A.pjTouche(p, m.id, false, 0, 'j0');
    expect(A.toucheNotee(p, m, false, 0, 'j0')).toEqual({ cran: 1, montant: 8 });
    A.pjTouche(p, m.id, false, 0, 'j0');
    expect(A.toucheNotee(p, m, false, 0, 'j0').cran).toBe(0);
    // Un jet ordinaire garde l'ordre habituel.
    A.pjTouche(p, m.id, false, 1, 'j0');
    expect(A.toucheNotee(p, m, false, 1, 'j0')).toEqual({ cran: 1, montant: 8 });
  });

  it('la table corrige les dégâts vraiment pris', () => {
    const p = partie();
    const s = p.salles[0];
    lancerCombat(p, s, [{ type: 'fort.lourd', n: 1 }]);
    const m = s.combat!.monstres[0];
    m.dernier = [{ k: 'atk', nom: 'Coup', d1: 12, d2: 9, bonus: 5, degats: 9, critique: 21, type: 'tranchant', note: '' }];
    A.pjAjuste(p, m.id, false, 0, 'j1', 4);
    expect(p.journal).toHaveLength(0);
    A.pjTouche(p, m.id, false, 0, 'j1');
    A.pjAjuste(p, m.id, false, 0, 'j1', 4);
    expect(A.toucheNotee(p, m, false, 0, 'j1')).toEqual({ cran: 1, montant: 4, ajuste: true });
    A.pjAjuste(p, m.id, false, 0, 'j1', 0);
    expect(A.toucheNotee(p, m, false, 0, 'j1').montant).toBe(0);
    // Un nouvel appui repart du chiffre de l'attaque.
    A.pjTouche(p, m.id, false, 0, 'j1');
    expect(A.toucheNotee(p, m, false, 0, 'j1')).toEqual({ cran: 2, montant: 21 });
  });
});

describe('fouille critique', () => {
  it('trouve la cache quel que soit son DD', () => {
    const p = partie('fort', 'FOUILLE', 'long');
    const s = p.salles.find((x) => x.cache)!;
    p.ici = s.id;
    s.cache!.dd = 99;
    A.fouiller(p, 2, 6, true);
    expect(s.cache!.pris).toBe(true);
    expect(s.trouve).not.toBe('');
  });

  it("trouve quand même quelques pièces là où rien n'était caché, sans objet magique", () => {
    const p = partie('fort', 'FOUILLE', 'long');
    const s = p.salles.find((x) => !x.cache && x.genre !== 'entree' && x.genre !== 'boss')!;
    p.ici = s.id;
    A.fouiller(p, 0, 6, true);
    expect(s.fouillee).toBe(true);
    expect(p.or).toBeGreaterThan(0);
    expect(p.butin.every((o) => / po$/.test(o.n))).toBe(true);
    expect(s.trouve).toContain('po');
    // Sans critique, une salle vide reste vide.
    const q = partie('fort', 'FOUILLE', 'long');
    q.ici = s.id;
    A.fouiller(q, 30, 6);
    expect(q.or).toBe(0);
  });
});

describe('risque du repos court', () => {
  it('se règle de 0 à 6 sur six', () => {
    const p = partie();
    expect(A.risqueDuRepos(p)).toBe(2);
    A.reglerRisqueDuRepos(p, 0);
    A.repos(p, undefined, 1);
    expect(p.salles[0].combat).toBeUndefined();
    expect(p.repos).toBe(1);
    A.reglerRisqueDuRepos(p, 4);
    A.repos(p, undefined, 5);
    expect(p.repos).toBe(2);
    A.repos(p, undefined, 4);
    expect(p.salles[0].combat!.fini).toBe(false);
    A.reglerRisqueDuRepos(p, 99);
    expect(A.risqueDuRepos(p)).toBe(6);
  });
});

describe('meubles', () => {
  it("un ensemble de meubles prend 2 × 2 cases, une pièce longue 2 × 1, le reste une case", () => {
    expect(gabaritDe('lit et fauteuils')).toEqual([2, 2]);
    expect(gabaritDe('tables et bancs')).toEqual([2, 2]);
    expect(gabaritDe('sarcophage')).toEqual([2, 1]);
    expect(gabaritDe('coffres')).toEqual([1, 1]);
  });

  it('les grands meubles tiennent dans la salle, sans se chevaucher ni boucher une porte', () => {
    let grands = 0;
    for (const theme of Object.keys(THEMES)) {
      for (let i = 0; i < 25; i++) {
        const p = partie(theme, `M${i}`, 'long');
        for (const s of p.salles) {
          const vues = new Set<string>();
          for (const d of s.decors) {
            if ((d.l ?? 1) * (d.h ?? 1) > 1) {
              grands++;
              expect(d.t).toBe('abri');
            }
            for (const [x, y] of casesDe(d)) {
              expect(x >= 0 && y >= 0 && x < s.l && y < s.h, `${theme} M${i} salle ${s.id}`).toBe(true);
              expect(vues.has(`${x},${y}`), `${theme} M${i} salle ${s.id} : chevauchement`).toBe(false);
              vues.add(`${x},${y}`);
            }
          }
          // La bulle d'une case parle du meuble sur toutes les cases qu'il couvre.
          const grand = s.decors.find((d) => (d.l ?? 1) > 1);
          if (grand) expect(decrireCase(p, s, grand.x + 1, grand.y).lignes.join(' ')).toContain(s.noms.abri![0].toUpperCase() + s.noms.abri!.slice(1));
        }
      }
    }
    expect(grands).toBeGreaterThan(50);
  });

  function avecMeuble(): { p: Partie; s: Salle; i: number } {
    for (let g = 0; g < 80; g++) {
      const p = partie('fort', `D${g}`, 'long');
      for (const s of p.salles) {
        const i = s.decors.findIndex((d) => estMobile(s, d));
        if (i >= 0) {
          p.ici = s.id;
          return { p, s, i };
        }
      }
    }
    throw new Error('aucun meuble mobile');
  }

  it('un meuble mobile se déplace vers une place libre, et seulement là', () => {
    const { p, s, i } = avecMeuble();
    const d = s.decors[i];
    const avant = [d.x, d.y];
    // Une place libre quelque part dans la salle.
    let cible: [number, number] | null = null;
    for (let x = 0; x < s.l && !cible; x++) for (let y = 0; y < s.h && !cible; y++) if ((x !== d.x || y !== d.y) && peutAller(s, d, x, y)) cible = [x, y];
    expect(cible).not.toBeNull();
    A.deplacerDecor(p, i, cible![0], cible![1]);
    expect([d.x, d.y]).toEqual(cible);
    expect(couvre(d, cible![0], cible![1])).toBe(true);
    // Hors de la salle, ou sur un autre décor : il ne bouge pas.
    A.deplacerDecor(p, i, -1, 0);
    A.deplacerDecor(p, i, s.l, s.h);
    expect([d.x, d.y]).toEqual(cible);
    const autre = s.decors.find((x) => x !== d);
    if (autre) {
      A.deplacerDecor(p, i, autre.x, autre.y);
      expect([d.x, d.y]).toEqual(cible);
    }
    expect(avant).not.toEqual(cible);
  });

  it('un pilier ou un décor scellé ne se déplace pas', () => {
    const p = partie('crypte', 'FIXE', 'long');
    for (const s of p.salles) {
      p.ici = s.id;
      s.decors.forEach((d, i) => {
        if (estMobile(s, d)) return;
        const [x, y] = [d.x, d.y];
        A.deplacerDecor(p, i, 1, 1);
        expect([d.x, d.y]).toEqual([x, y]);
      });
    }
  });
});

describe('typographie', () => {
  it("met une espace insécable avant « ; : ! ? » et dans les guillemets", () => {
    const nb = '\u00a0';
    expect(typographier('Une niche et sa lampe ; en bas, une cloche.')).toBe(`Une niche et sa lampe${nb}; en bas, une cloche.`);
    expect(typographier('« Qui va là ? »')).toBe(`«${nb}Qui va là${nb}?${nb}»`);
    expect(typographier('DD 13 : réussi !')).toBe(`DD 13${nb}: réussi${nb}!`);
    expect(typographier('rien à changer.')).toBe('rien à changer.');
  });
});

describe('deux attaques en mêlée à partir du niveau 5', () => {
  const coups = (type: string, niveau: number) => {
    const p = A.nouvellePartie({ theme: type.split('.')[0], n: 4, niveau, difficulte: 'std', longueur: 'moyen', graine: 'DEUX' });
    const s = p.salles[0];
    lancerCombat(p, s, [{ type, n: 1 }]);
    const m = s.combat!.monstres[0];
    A.tourMonstre(p, m.id);
    return (m.dernier ?? []).filter((l) => l.k === 'atk');
  };

  it('les combattants de mêlée frappent deux fois, et le second coup peut changer de cible', () => {
    for (const theme of Object.keys(THEMES)) {
      for (const role of ['lourd', 'meute']) {
        expect(coups(`${theme}.${role}`, 4), `${theme}.${role} niveau 4`).toHaveLength(1);
        const deux = coups(`${theme}.${role}`, 5);
        expect(deux, `${theme}.${role} niveau 5`).toHaveLength(2);
        const second = deux[1];
        if (second.k === 'atk') expect(second.note).toContain('le PJ le plus proche à portée');
      }
      // Les petits et les tireurs gardent une seule attaque.
      expect(coups(`${theme}.essaim`, 8)).toHaveLength(1);
      expect(coups(`${theme}.tireur`, 8)).toHaveLength(1);
    }
  });
});

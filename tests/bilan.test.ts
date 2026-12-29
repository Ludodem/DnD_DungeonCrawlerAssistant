import { describe, expect, it } from 'vitest';
import { DEFS } from '../src/contenu';
import { bilan } from '../src/moteur/bilan';
import { jouerTour, lancerCombat } from '../src/moteur/combat';
import * as A from '../src/moteur/partie';
import type { Partie, Reglages, Salle } from '../src/moteur/types';
import { estimerRang, nomCr, valeurType } from '../src/moteur/xp';

const reglages = (niveau = 5, n = 4): Reglages => ({ theme: 'saline', n, niveau, difficulte: 'std', longueur: 'moyen', graine: 'BILAN' });
function scene(parts: { type: string; n: number }[], niveau = 5): { p: Partie; s: Salle } {
  const p = A.nouvellePartie({ ...reglages(niveau), theme: parts[0].type.split('.')[0] });
  const s = A.salleIci(p);
  lancerCombat(p, s, parts);
  return { p, s };
}

describe('CR estimé', () => {
  it('retrouve des repères connus', () => {
    // Les chiffres typiques des créatures du SRD (PV médians par CR) redonnent leur CR.
    expect(nomCr(estimerRang(13, 13, 5, 3))).toBe('1/4');
    expect(nomCr(estimerRang(26, 13, 12, 3))).toBe('1');
    expect(nomCr(estimerRang(45, 13, 17, 3))).toBe('2');
    expect(nomCr(estimerRang(65, 13, 23, 4))).toBe('3');
    expect(nomCr(estimerRang(104, 15, 35, 6))).toBe('5');
    // Très fragile et inoffensif : CR 0. Énorme sur les quatre chiffres : le plafond, CR 20.
    expect(nomCr(estimerRang(4, 10, 1, 2))).toBe('0');
    expect(nomCr(estimerRang(900, 22, 300, 14))).toBe('20');
  });

  it('donne une valeur à chaque monstre, qui ne baisse jamais quand le niveau monte', () => {
    for (const type of Object.keys(DEFS)) {
      let avant = 0;
      for (let niveau = 1; niveau <= 10; niveau++) {
        const { p, s } = scene([{ type, n: 1 }], niveau);
        const m = s.combat!.monstres[0];
        expect(m.xp).toBeGreaterThan(0);
        expect(m.cr).toBeTruthy();
        expect(m.xp!).toBeGreaterThanOrEqual(avant);
        expect(valeurType(p, type, m.pvMax).xp).toBeGreaterThan(0);
        avant = m.xp!;
      }
    }
  });
});

describe('bilan de sortie', () => {
  it('sépare les ennemis rencontrés des ennemis vaincus', () => {
    const { p, s } = scene([{ type: 'saline.meute', n: 3 }]);
    const [a, b] = s.combat!.monstres;
    const xp = a.xp!;
    A.degats(p, a.id, 999, '');
    A.retirer(p, b.id);
    const r = bilan(p);
    expect(r.nbRencontres).toBe(3);
    expect(r.xpRencontres).toBe(3 * xp);
    expect(r.nbVaincus).toBe(1);
    expect(r.xpVaincus).toBe(xp);
    expect(r.combats[0].monstres.map((m) => m.etat)).toEqual(['vaincu', 'parti', 'debout']);
  });

  it("laisse la table corriger ce que l'outil a vu, dans les deux sens", () => {
    const { p, s } = scene([{ type: 'saline.meute', n: 3 }]);
    const [a, b, c] = s.combat!.monstres;
    const xp = a.xp!;
    A.degats(p, a.id, 999, '');
    // Oublié en plein combat : on le coche après coup.
    A.compter(p, s.id, c.id, true);
    expect(bilan(p).xpVaincus).toBe(2 * xp);
    // Tué selon l'outil, mais la table estime qu'il ne compte pas.
    A.compter(p, s.id, a.id, false);
    expect(bilan(p).xpVaincus).toBe(xp);
    A.compterSalle(p, s.id, true);
    expect(bilan(p).xpVaincus).toBe(bilan(p).xpRencontres);
    A.compterSalle(p, s.id, false);
    expect(bilan(p).xpVaincus).toBe(0);
    // La correction ne touche pas au combat lui-même.
    expect(b.mort).toBeUndefined();
    expect(a.mort).toBe(true);
  });

  it('un combat clos par la table reste visible : tout est rencontré, rien de compté par défaut', () => {
    const { p } = scene([{ type: 'saline.lourd', n: 2 }]);
    A.clore(p);
    const r = bilan(p);
    expect(r.nbRencontres).toBe(2);
    expect(r.nbVaincus).toBe(0);
    expect(r.xpRencontres).toBeGreaterThan(0);
  });

  it('compte les renforts apparus en cours de combat', () => {
    const { p, s } = scene([{ type: 'saline.boss', n: 1 }]);
    const avant = bilan(p).nbRencontres;
    jouerTour(p, s, s.combat!.monstres[0]);
    jouerTour(p, s, s.combat!.monstres[0]);
    expect(bilan(p).nbRencontres).toBeGreaterThan(avant);
  });

  it("sait lire une partie enregistrée avant l'arrivée de l'XP", () => {
    const { p, s } = scene([{ type: 'saline.meute', n: 2 }]);
    const attendu = bilan(p).xpRencontres;
    for (const m of s.combat!.monstres) {
      delete m.cr;
      delete m.xp;
    }
    expect(bilan(p).xpRencontres).toBeGreaterThan(0);
    // Les PV réels varient de 10 % autour du nominal : l'estimation reste dans le même ordre de grandeur.
    expect(bilan(p).xpRencontres).toBeLessThanOrEqual(attendu * 3);
  });

  it('sortir puis revenir ne change rien à la partie', () => {
    const { p } = scene([{ type: 'saline.meute', n: 1 }]);
    const avant = JSON.stringify({ ...p, sorti: false });
    A.sortir(p);
    expect(p.sorti).toBe(true);
    A.revenir(p);
    expect(JSON.stringify(p)).toBe(avant);
  });

  it("une salle sans combat n'apparaît pas, et un donjon sans combat donne zéro", () => {
    const p = A.nouvellePartie(reglages());
    const r = bilan(p);
    expect(r.combats).toEqual([]);
    expect(r.xpRencontres).toBe(0);
    expect(r.sallesExplorees).toBe(1);
  });
});

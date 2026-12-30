import { describe, expect, it } from 'vitest';
import { DEFS, THEMES } from '../src/contenu';
import { bilan } from '../src/moteur/bilan';
import { caseDePorte, nomSortie, SORTIES } from '../src/moteur/generation';
import { gagner, objetsDe, vivant } from '../src/moteur/combat';
import { budgetXp } from '../src/moteur/echelle';
import * as A from '../src/moteur/partie';
import { EXCEDENT, lots, objetsAttendus, RARETES, rythme, tirerObjet, XP_POUR_MONTER, xpDuDonjon } from '../src/moteur/tresor';
import { mulberry } from '../src/moteur/hasard';
import type { Partie, Reglages } from '../src/moteur/types';

const reglages = (plus: Partial<Reglages> = {}): Reglages => ({ theme: 'fort', n: 4, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'TRESOR', ...plus });
const tousLesObjets = (p: Partie) => lots(p).flatMap(objetsDe);
/** Place le groupe dans une salle, comme s'il venait d'y entrer. */
function aller(p: Partie, id: number): void {
  p.ici = id;
  p.salles[id].exploree = true;
}

describe('calibrage des objets magiques', () => {
  it('reprend les repères du jeu', () => {
    // SRD : 6 500 XP pour le niveau 5, 14 000 pour le niveau 6.
    expect(XP_POUR_MONTER[5]).toBe(14000 - 6500);
    expect(XP_POUR_MONTER.slice(1, 5).reduce((a, x) => a + x, 0)).toBe(6500);
    // DMG : 11 objets du niveau 1 au niveau 4, 34 du niveau 5 au niveau 10.
    // DMG : seuils du d100 de la rareté aléatoire, par tranche de niveaux.
    expect(rythme(3).poids).toEqual([54, 37, 9, 0]);
    expect(rythme(7).poids).toEqual([30, 51, 17, 2]);
    expect(rythme(3).parNiveau * 4).toBeCloseTo(11);
    expect(rythme(7).parNiveau * 6).toBeCloseTo(34);
  });

  it("donne à un donjon la part d'objets qui correspond à son XP", () => {
    const p = A.nouvellePartie(reglages());
    const part = xpDuDonjon(p) / 4 / XP_POUR_MONTER[5];
    // DMG : une aventure peut contenir 25 % d'objets en plus, tous ne seront pas trouvés.
    expect(EXCEDENT).toBe(1.25);
    expect(objetsAttendus(p)).toBeCloseTo(part * (34 / 6) * 1.25);
    // Un donjon plus long, ou un groupe plus nombreux, rapporte plus.
    expect(objetsAttendus(A.nouvellePartie(reglages({ longueur: 'long' })))).toBeGreaterThan(objetsAttendus(A.nouvellePartie(reglages({ longueur: 'court' }))));
  });

  it('reste dans un ordre de grandeur raisonnable à tous les niveaux', () => {
    for (const theme of Object.keys(THEMES)) {
      for (const niveau of [1, 3, 5, 8, 10]) {
        let total = 0;
        for (let i = 0; i < 40; i++) {
          const n = tousLesObjets(A.nouvellePartie(reglages({ theme, niveau, graine: `N${i}` }))).length;
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(6);
          total += n;
        }
        expect(total / 40).toBeLessThanOrEqual(5);
      }
    }
  });

  it('respecte les raretés de la tranche de niveaux', () => {
    const r = mulberry(42);
    const bas = A.nouvellePartie(reglages({ niveau: 3 }));
    const haut = A.nouvellePartie(reglages({ niveau: 8 }));
    const compte = (p: Partie) => {
      const c: Record<string, number> = {};
      for (let i = 0; i < 3000; i++) {
        const o = tirerObjet(r, p);
        expect(RARETES).toContain(o.rarete);
        expect(o.n && o.t).toBeTruthy();
        c[o.rarete!] = (c[o.rarete!] ?? 0) + 1;
      }
      return c;
    };
    const b = compte(bas);
    const h = compte(haut);
    // Avant le niveau 5 : jamais de très rare, et les communs dominent.
    expect(b['très rare']).toBeUndefined();
    expect(b.commun).toBeGreaterThan(b['peu commun']);
    expect(b.rare / 3000).toBeLessThan(0.15);
    // À partir du niveau 5 : les peu communs dominent, le très rare reste exceptionnel.
    expect(h['peu commun']).toBeGreaterThan(h.commun);
    expect(h['très rare'] / 3000).toBeLessThan(0.06);
  });
});

describe('placement des trésors', () => {
  it('le boss a toujours son lot, les coffres et les caches suivent la longueur du donjon', () => {
    for (const theme of Object.keys(THEMES)) {
      for (const [longueur, coffres, caches] of [['court', [0, 1], 1], ['moyen', [1, 1], 2], ['long', [2, 2], 3], ['expedition', [3, 3], 4]] as const) {
        for (let i = 0; i < 40; i++) {
          const p = A.nouvellePartie(reglages({ theme, longueur, graine: `C${i}` }));
          const boss = p.salles.find((s) => s.genre === 'boss')!;
          // Le boss garde le meilleur objet du donjon.
          const rang = (o: { rarete?: string }) => RARETES.indexOf(o.rarete as never);
          expect(objetsDe(boss.butin!).length).toBeGreaterThanOrEqual(1);
          expect(rang(objetsDe(boss.butin!)[0])).toBe(Math.max(...tousLesObjets(p).map(rang)));
          const nbCoffres = p.salles.filter((s) => s.coffre).length;
          expect(nbCoffres).toBeGreaterThanOrEqual(coffres[0]);
          expect(nbCoffres).toBeLessThanOrEqual(coffres[1]);
          expect(p.salles.filter((s) => s.cache).length).toBe(caches);
          // Ni coffre ni cache à l'entrée ou chez le boss, et jamais les deux dans la même salle.
          for (const s of p.salles) {
            if (s.genre === 'entree' || s.genre === 'boss') expect(s.coffre || s.cache).toBeFalsy();
            expect(s.coffre && s.cache).toBeFalsy();
          }
          // Même graine, mêmes trésors.
          expect(lots(A.nouvellePartie(reglages({ theme, longueur, graine: `C${i}` })))).toEqual(lots(p));
        }
      }
    }
  });
});

describe('coffres', () => {
  function avecCoffre(genre: 'simple' | 'verrou' | 'piege'): Partie {
    for (let i = 0; i < 400; i++) {
      const p = A.nouvellePartie(reglages({ graine: `K${i}` }));
      const s = p.salles.find((x) => x.coffre?.genre === genre);
      if (s) {
        aller(p, s.id);
        return p;
      }
    }
    throw new Error(`aucun coffre ${genre}`);
  }

  it("s'ouvre une seule fois et son contenu rejoint le butin", () => {
    const p = avecCoffre('simple');
    const k = A.salleIci(p).coffre!;
    const attendu = k.lot.or;
    A.ouvrirCoffre(p);
    expect(k.ouvert).toBe(true);
    expect(p.or).toBe(attendu);
    expect(k.resultat).toContain('Dedans');
    A.ouvrirCoffre(p);
    expect(p.or).toBe(attendu);
  });

  it("un coffre piégé se déclenche, sauf s'il a été bien examiné", () => {
    const a = avecCoffre('piege');
    A.ouvrirCoffre(a);
    expect(A.salleIci(a).coffre!.piege!.degats).toBeGreaterThan(0);
    const b = avecCoffre('piege');
    A.ouvrirCoffre(b, 2);
    expect(A.salleIci(b).coffre!.piege).toBeDefined();
    const c = avecCoffre('piege');
    A.ouvrirCoffre(c, 30);
    expect(A.salleIci(c).coffre!.piege).toBeUndefined();
    expect(c.or).toBeGreaterThan(0);
  });
});

describe('fouilles et patrouilles', () => {
  /** Une partie où le groupe se tient dans une salle sans combat qui abrite une cache. */
  function avecCache(): Partie {
    for (let i = 0; i < 200; i++) {
      const p = A.nouvellePartie(reglages({ graine: `F${i}` }));
      const s = p.salles.find((x) => x.cache && x.genre !== 'combat');
      if (s) {
        aller(p, s.id);
        return p;
      }
    }
    throw new Error('aucune cache hors combat');
  }

  it('une bonne fouille trouve la cache, une mauvaise non, et on ne fouille qu\'une fois', () => {
    const a = avecCache();
    A.fouiller(a, 30, 6);
    expect(a.or).toBe(A.salleIci(a).cache!.or);
    A.fouiller(a, 30, 6);
    expect(a.or).toBe(A.salleIci(a).cache!.or);
    const b = avecCache();
    A.fouiller(b, 1, 6);
    expect(b.or).toBe(0);
    expect(A.salleIci(b).fouillee).toBe(true);
  });

  it('sur un 1, une patrouille légère arrive ; sinon rien', () => {
    const calme = avecCache();
    A.fouiller(calme, 30, 4);
    expect(A.salleIci(calme).combat).toBeUndefined();

    const p = avecCache();
    A.fouiller(p, 30, 1);
    const f = A.salleIci(p).combat!;
    expect(f.fini).toBe(false);
    expect(f.monstres.length).toBeGreaterThanOrEqual(2);
    expect(f.monstres.length).toBeLessThanOrEqual(5);
    // Légère : aucun monstre spécial, et moins lourde qu'un combat ordinaire du donjon.
    expect(f.monstres.every((m) => !DEFS[m.type].fixe)).toBe(true);
    expect(f.monstres.reduce((a, m) => a + m.xp!, 0)).toBeLessThanOrEqual(0.6 * budgetXp(p.reglages));
    expect(p.annonce).toContain('patrouille');
    // Elle compte dans le bilan comme n'importe quel combat.
    expect(bilan(p).nbRencontres).toBe(f.monstres.length);
  });

  it('la patrouille entre par une porte ou un escalier, groupée devant, et vient plutôt d\'une salle inconnue', () => {
    for (const theme of Object.keys(THEMES)) {
      for (let i = 0; i < 40; i++) {
        const p = A.nouvellePartie(reglages({ theme, graine: `P${i}` }));
        const s = p.salles.find((x) => x.genre !== 'entree' && x.genre !== 'boss' && x.genre !== 'combat')!;
        aller(p, s.id);
        A.fouiller(p, 1, 1);
        const pions = s.combat!.monstres;
        const dir = SORTIES.find((k) => s.portes[k] && pions[0].msg.includes(nomSortie(k)))!;
        expect(dir).toBeDefined();
        expect(p.annonce).toContain(nomSortie(dir));
        const [ox, oy] = caseDePorte(s, dir, s.portes[dir]!.pos);
        // Tous au plus près de la porte, chacun sur sa case, jamais dans un décor.
        const cases = pions.map((m) => m.pos!);
        expect(new Set(cases.map(([x, y]) => `${x},${y}`)).size).toBe(cases.length);
        for (const [x, y] of cases) {
          expect(Math.max(Math.abs(x - ox), Math.abs(y - oy))).toBeLessThanOrEqual(3);
          expect(s.decors.some((d) => d.t !== 'difficile' && d.x === x && d.y === y)).toBe(false);
        }
        expect(pions.every((m) => m.msg === pions[0].msg)).toBe(true);
        // S'il existe une porte ouverte vers une salle jamais vue, c'est par là qu'elle arrive.
        const versInconnu = SORTIES.filter((k) => s.portes[k] && !s.portes[k]!.verrou && !p.salles[s.portes[k]!.vers].exploree);
        if (versInconnu.length) expect(versInconnu).toContain(dir);
      }
    }
  });

  it('rouvre le combat de la salle si elle en avait eu un, sans redonner son butin', () => {
    const p = A.nouvellePartie(reglages());
    const s = p.salles.find((x) => x.genre === 'combat')!;
    A.aller(p, (Object.keys(p.salles[0].portes) as ('N' | 'E' | 'S' | 'O')[])[0]);
    aller(p, s.id);
    if (!s.combat) A.ajouter(p, 'fort.lourd');
    A.clore(p);
    const orAvant = p.or;
    const avant = s.combat!.monstres.length;
    A.roundSuivant(p);
    A.fouiller(p, 1, 1);
    expect(s.combat!.fini).toBe(false);
    // Un nouveau combat : on repart du round 1, pour que le plan montre où se placent les arrivants.
    expect(s.combat!.round).toBe(1);
    expect(s.combat!.monstres.length).toBeGreaterThan(avant);
    for (const m of s.combat!.monstres.filter(vivant)) A.degats(p, m.id, 999, '');
    expect(s.combat!.fini).toBe(true);
    expect(p.or).toBe(orAvant);
  });

  it('pas plus de deux patrouilles par donjon', () => {
    const p = A.nouvellePartie(reglages({ longueur: 'long' }));
    let patrouilles = 0;
    for (const s of p.salles.filter((x) => x.genre !== 'entree' && x.genre !== 'boss')) {
      aller(p, s.id);
      const avant = s.combat?.monstres.length ?? 0;
      A.fouiller(p, 1, 1);
      if ((s.combat?.monstres.length ?? 0) > avant) patrouilles++;
    }
    expect(patrouilles).toBe(A.MAX_PATROUILLES);
    expect(p.patrouilles).toBe(A.MAX_PATROUILLES);
  });
});

describe('bilan des trésors', () => {
  it('compte ce qui est resté dans le donjon', () => {
    const p = A.nouvellePartie(reglages());
    const total = lots(p).length;
    expect(bilan(p).tresorsLaisses).toBe(total);
    const s = p.salles.find((x) => x.cache)!;
    aller(p, s.id);
    A.fouiller(p, 30, 6);
    expect(bilan(p).tresorsLaisses).toBe(total - 1);
  });

  it("lit encore un lot à l'ancienne forme, d'une partie déjà enregistrée", () => {
    const p = A.nouvellePartie(reglages());
    gagner(p, p.salles[0], { or: 10, objet: { n: 'Vieille potion', t: '' } });
    expect(p.or).toBe(10);
    expect(p.butin.map((x) => x.n)).toContain('Vieille potion');
  });
});

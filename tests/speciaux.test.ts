import { describe, expect, it } from 'vitest';
import { DEFS, THEMES } from '../src/contenu';
import { bilan } from '../src/moteur/bilan';
import { caDe, estBeni, infligerDegats, jouerTour, lancerCombat, vivant } from '../src/moteur/combat';
import { lancer } from '../src/moteur/echelle';
import { choisirSpecial, composer, generer } from '../src/moteur/generation';
import * as A from '../src/moteur/partie';
import type { Partie, Reglages, Salle } from '../src/moteur/types';

const reglages = (theme: string, niveau = 5, n = 4): Reglages => ({ theme, n, niveau, difficulte: 'std', longueur: 'long', graine: 'SPECIAL' });
function scene(parts: { type: string; n: number }[], niveau = 5): { p: Partie; s: Salle } {
  const p = A.nouvellePartie(reglages(parts[0].type.split('.')[0], niveau));
  const s = A.salleIci(p);
  lancerCombat(p, s, parts);
  return { p, s };
}
const BLOCS = Object.keys(DEFS).filter((t) => DEFS[t].fixe);

describe('monstres repris du SRD', () => {
  it('lance les dés écrits', () => {
    for (let i = 0; i < 200; i++) {
      const d = lancer('2d6+3');
      expect(d.total).toBeGreaterThanOrEqual(5);
      expect(d.total).toBeLessThanOrEqual(15);
      expect(d.extra).toBeGreaterThanOrEqual(2);
      expect(lancer('1d4').total).toBeLessThanOrEqual(4);
    }
  });

  it('chaque thème en a cinq, rangés en trois rôles du plus faible au plus fort, plus un rôle inventé', () => {
    // Un thème à gardiens a ses propres combats surprenants, sans monstre du SRD.
    for (const t of Object.values(THEMES).filter((x) => !x.gardes)) {
      expect(Object.keys(t.blocs)).toHaveLength(5);
      expect(Object.keys(t.speciaux)).toHaveLength(4);
      expect(t.speciaux.sorcier).toEqual(['lanceur']);
      const cr = (id: string) => t.blocs[id].fixe!.xp;
      for (const [role, echelle] of Object.entries(t.speciaux)) {
        if (role === 'sorcier') continue;
        for (const id of echelle) expect(t.blocs[id]).toBeDefined();
        for (let i = 1; i < echelle.length; i++) expect(cr(echelle[i])).toBeGreaterThan(cr(echelle[i - 1]));
      }
    }
  });

  it('gardent les valeurs de leur bloc, quel que soit le niveau du groupe', () => {
    for (const type of BLOCS) {
      const fixe = DEFS[type].fixe!;
      for (const niveau of [1, 5, 10]) {
        const { p, s } = scene([{ type, n: 1 }], niveau);
        const m = s.combat!.monstres[0];
        expect(m.pvMax).toBe(fixe.pv);
        expect(caDe(p, m)).toBe(fixe.ca);
        expect(m.cr).toBe(fixe.cr);
        expect(m.xp).toBe(fixe.xp);
        expect(bilan(p).xpRencontres).toBe(fixe.xp);
      }
    }
  });

  it('savent jouer douze tours de suite, seuls ou entourés', () => {
    for (const type of BLOCS) {
      const theme = type.split('.')[0];
      const { p, s } = scene([{ type, n: 1 }, { type: `${theme}.lourd`, n: 2 }]);
      const [m, allie] = s.combat!.monstres;
      for (let t = 0; t < 12; t++) {
        if (t === 4) allie.pv = Math.floor(allie.pvMax / 3);
        jouerTour(p, s, m);
        expect(m.dernier!.length).toBeGreaterThan(0);
        for (const l of m.dernier!) {
          if (l.k === 'atk') expect(l.degats).toBeGreaterThan(0);
          if (l.k === 'save') expect(l.degats > 0 || l.echec.length > 0).toBe(true);
        }
      }
      // La partie reste du JSON pur.
      expect(JSON.parse(JSON.stringify(p))).toEqual(p);
    }
  });
});

describe('concentration', () => {
  it('un coup violent la rompt presque à coup sûr, et le sort prend fin', () => {
    const { p, s } = scene([{ type: 'fort.fanatique', n: 1 }]);
    const m = s.combat!.monstres[0];
    jouerTour(p, s, m);
    expect(m.conc).toBeTruthy();
    m.pv = m.pvMax = 1000;
    // 100 dégâts : DD 50, impossible à réussir.
    infligerDegats(p, s, m, 100, '');
    expect(m.conc).toBeUndefined();
    expect(m.msg).toContain('prend fin');
  });

  it('tient toujours face à un coup faible quand la sauvegarde ne peut pas rater', () => {
    const { p, s } = scene([{ type: 'fort.fanatique', n: 1 }]);
    const m = s.combat!.monstres[0];
    jouerTour(p, s, m);
    DEFS['fort.fanatique'].fixe!.js.con += 20;
    try {
      for (let i = 0; i < 20; i++) infligerDegats(p, s, m, 1, '');
      expect(m.conc).toBeTruthy();
    } finally {
      DEFS['fort.fanatique'].fixe!.js.con -= 20;
    }
  });

  it('tombe avec le monstre, et la table peut y mettre fin elle-même', () => {
    const a = scene([{ type: 'fort.fanatique', n: 1 }]);
    jouerTour(a.p, a.s, a.s.combat!.monstres[0]);
    A.finConcentration(a.p, a.s.combat!.monstres[0].id);
    expect(a.s.combat!.monstres[0].conc).toBeUndefined();

    const b = scene([{ type: 'fort.fanatique', n: 1 }, { type: 'fort.lourd', n: 1 }]);
    jouerTour(b.p, b.s, b.s.combat!.monstres[0]);
    A.horsCombat(b.p, b.s.combat!.monstres[0].id);
    expect(b.s.combat!.monstres[0].conc).toBeUndefined();
  });

  it('une Bénédiction profite à ses cibles tant que son auteur se concentre', () => {
    const { p, s } = scene([{ type: 'fort.pretre', n: 1 }, { type: 'fort.lourd', n: 3 }]);
    const [pretre, a, b, c] = s.combat!.monstres;
    jouerTour(p, s, pretre);
    expect(pretre.conc).toBe('Bénédiction');
    expect([pretre, a, b].every((m) => estBeni(s, m))).toBe(true);
    expect(estBeni(s, c)).toBe(false);
    pretre.pv = pretre.pvMax = 1000;
    infligerDegats(p, s, pretre, 100, '');
    expect([pretre, a, b].some((m) => estBeni(s, m))).toBe(false);
  });

  it('le soigneur relève son allié le plus blessé', () => {
    const { p, s } = scene([{ type: 'fort.pretre', n: 1 }, { type: 'fort.lourd', n: 2 }]);
    const [pretre, a, b] = s.combat!.monstres;
    a.pv = Math.floor(a.pvMax / 4);
    b.pv = b.pvMax - 1;
    const avant = a.pv;
    jouerTour(p, s, pretre);
    expect(a.pv).toBeGreaterThan(avant);
    expect(b.pv).toBe(b.pvMax - 1);
  });
});

describe('réaction de Bouclier', () => {
  it("dévie une attaque qui passait de peu, tient jusqu'à son tour, et s'épuise", () => {
    const { p, s } = scene([{ type: 'tour.mage', n: 1 }], 10);
    const m = s.combat!.monstres[0];
    const ca = DEFS['tour.mage'].fixe!.ca;
    A.touche(p, m.id, ca - 1);
    expect(m.msg).toContain('ne le touche pas');
    expect(m.mem?.bouclierActif).toBeFalsy();
    A.touche(p, m.id, ca + 2);
    expect(m.msg).toContain('Bouclier');
    expect(caDe(p, m)).toBe(ca + 5);
    // Une attaque trop forte passe quand même, sans dépenser de réaction.
    A.touche(p, m.id, ca + 9);
    expect(m.msg).toContain('le touche,');
    jouerTour(p, s, m);
    expect(caDe(p, m)).toBe(ca);
    for (let i = 0; i < 5; i++) {
      A.touche(p, m.id, ca);
      jouerTour(p, s, m);
    }
    expect(m.mem?.bouclier).toBe(3);
    A.touche(p, m.id, ca);
    expect(m.msg).toContain('le touche,');
  });
});

describe('combats surprenants', () => {
  it('un ou deux par donjon, jamais le premier combat, avec des rôles différents', () => {
    for (const theme of Object.keys(THEMES)) {
      for (const [longueur, min, max] of [['court', 0, 1], ['moyen', 1, 1], ['long', 2, 2], ['expedition', 2, 2]] as const) {
        for (let i = 0; i < 80; i++) {
          const salles = generer({ ...reglages(theme), longueur, graine: `S${i}` });
          const speciaux = salles.filter((s) => s.special);
          expect(speciaux.length).toBeGreaterThanOrEqual(min);
          expect(speciaux.length).toBeLessThanOrEqual(max);
          expect(new Set(speciaux.map((s) => s.special)).size).toBe(speciaux.length);
          for (const s of speciaux) {
            expect(s.genre).toBe('combat');
            expect(THEMES[theme].speciaux[s.special!]).toBeDefined();
          }
          // Le premier combat (la salle la plus proche de l'entrée) reste un combat direct.
          const premier = salles.filter((s) => s.genre !== 'entree' && s.genre !== 'boss').sort((a, b) => a.profondeur - b.profondeur)[0];
          expect(premier.special).toBeUndefined();
        }
      }
    }
  });

  it('le monstre spécial suit le niveau du groupe et ne dépasse jamais sa portée', () => {
    for (const theme of Object.keys(THEMES)) {
      for (const role of Object.keys(THEMES[theme].speciaux)) {
        let avant = 0;
        for (let niveau = 1; niveau <= 10; niveau++) {
          const p = A.nouvellePartie(reglages(theme, niveau));
          const choix = choisirSpecial(p, role);
          if (!choix) {
            expect(avant).toBe(0);
            continue;
          }
          const fixe = DEFS[choix.type].fixe;
          if (!fixe) {
            // Un monstre inventé suit le niveau du groupe ; il n'apparaît qu'à partir du niveau 2.
            expect(niveau).toBeGreaterThanOrEqual(2);
            expect(choix.n).toBe(1);
            continue;
          }
          const cr = fixe.cr.includes('/') ? 0.25 : Number(fixe.cr);
          expect(cr).toBeLessThanOrEqual(Math.max(niveau / 2 + 0.5, niveau - 2.5));
          expect(choix.n).toBeGreaterThanOrEqual(1);
          expect(choix.n).toBeLessThanOrEqual(3);
          // En montant de niveau, on ne retombe jamais sur un bloc plus faible.
          expect(fixe.xp).toBeGreaterThanOrEqual(avant);
          avant = fixe.xp;
        }
      }
    }
  });

  it("ajoute le spécial à une escorte réduite, sans dépasser 7 pions à 4 joueurs", () => {
    // Les combats de gardiens n'ont pas d'escorte : ils ont leurs propres tests (rite.test.ts).
    for (const theme of Object.keys(THEMES).filter((t) => !THEMES[t].gardes)) {
      const p = A.nouvellePartie(reglages(theme, 6));
      for (const s of p.salles.filter((x) => x.special)) {
        const avec = composer(p, s);
        expect(avec[0].type).toMatch(new RegExp(`^${theme}\\.(${[...Object.keys(THEMES[theme].blocs), 'lanceur'].join('|')})$`));
        expect(avec.reduce((a, x) => a + x.n, 0)).toBeLessThanOrEqual(7);
        // Le spécial prend sa part du budget : l'escorte n'est jamais plus nombreuse que sans lui.
        const escorte = avec.slice(1).reduce((a, x) => a + x.n, 0);
        const sans = composer(p, { ...s, special: undefined }).reduce((a, x) => a + x.n, 0);
        expect(escorte).toBeLessThanOrEqual(sans);
        lancerCombat(p, s, avec);
        expect(s.combat!.monstres.some(vivant)).toBe(true);
      }
    }
  });
});

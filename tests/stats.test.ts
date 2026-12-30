import { describe, expect, it } from 'vitest';
import { DEFS } from '../src/contenu';
import { jouerTour, lancerCombat, vivant } from '../src/moteur/combat';
import * as A from '../src/moteur/partie';
import { resume, statistiques, texteTour } from '../src/moteur/stats';
import type { Partie, Salle } from '../src/moteur/types';

const NOMS = [{ nom: 'Korgun', joueur: 'Ludo' }, { nom: 'Mira' }, { nom: '  ' }];
function scene(parts = [{ type: 'fort.lourd', n: 3 }]): { p: Partie; s: Salle } {
  const p = A.nouvellePartie({ theme: 'fort', n: 4, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'STATS' }, NOMS);
  const s = p.salles[0];
  lancerCombat(p, s, parts);
  return { p, s };
}
const de = (p: Partie, nom: string) => statistiques(p).persos.find((x) => x.nom === nom)!;

describe('le groupe', () => {
  it('reprend les noms saisis et complète ceux qui manquent', () => {
    const { p } = scene();
    expect(p.persos!.map((x) => x.nom)).toEqual(['Korgun', 'Mira', 'PJ 3', 'PJ 4']);
    expect(p.persos![0].joueur).toBe('Ludo');
    expect(p.persos![1].joueur).toBeUndefined();
  });

  it('désigne un personnage, et le lâche au second appui', () => {
    const { p } = scene();
    A.designer(p, 'j1');
    expect(p.choisi).toBe('j1');
    A.designer(p, 'j1');
    expect(p.choisi).toBeUndefined();
    A.designer(p, 'inconnu');
    expect(p.choisi).toBeUndefined();
  });
});

describe('dégâts infligés', () => {
  it('une zone sur trois ennemis compte pour une seule attaque', () => {
    const { p, s } = scene();
    const [a, b, c] = s.combat!.monstres;
    A.designer(p, 'j0');
    A.degats(p, a.id, 22, 'feu', { nom: 'Boule de feu' });
    expect(A.attaqueEnCours(p)).toBe(true);
    A.degats(p, b.id, 33, 'feu', { suite: true });
    A.degats(p, c.id, 15, 'feu', { suite: true });
    A.degats(p, a.id, 12, 'tranchant');
    const k = de(p, 'Korgun');
    expect(k.degats).toBe(82);
    expect(k.attaques).toBe(2);
    expect(k.parAttaque).toBe(41);
    expect(k.meilleureAttaque!.total).toBe(70);
    expect(k.meilleureAttaque!.nom).toBe('Boule de feu');
    expect(texteTour(k.detail[0])).toBe('Combat 1, tour 1 : 22 + 33 + 15 feu (Boule de feu) ; 12 tranchant = 82');
    expect(k.part).toBe(1);
  });

  it("une attaque ne se prolonge ni d'un personnage à l'autre, ni d'un tour à l'autre", () => {
    const { p, s } = scene();
    const [a, b] = s.combat!.monstres;
    A.designer(p, 'j0');
    A.degats(p, a.id, 5, '');
    A.designer(p, 'j1');
    expect(A.attaqueEnCours(p)).toBe(false);
    A.degats(p, b.id, 7, '', { suite: true });
    A.roundSuivant(p);
    expect(A.attaqueEnCours(p)).toBe(false);
    A.degats(p, b.id, 4, '', { suite: true });
    expect(de(p, 'Korgun').attaques).toBe(1);
    const m = de(p, 'Mira');
    expect(m.attaques).toBe(2);
    expect(m.detail.map((t) => t.round)).toEqual([1, 2]);
    expect(statistiques(p).tours).toBe(2);
    // Le maximum en un tour : la stat que le groupe reporte dans son tableau.
    expect(m.meilleurTour!.total).toBe(7);
    expect(m.meilleurTour!.round).toBe(1);
  });

  it('compte ce que le monstre encaisse vraiment, et dit si le coup a été efficace', () => {
    const type = Object.keys(DEFS).find((t) => t.startsWith('fort.') && !DEFS[t].fixe && DEFS[t].res.length && DEFS[t].vul.length)!;
    const { p, s } = scene([{ type, n: 1 }]);
    const m = s.combat!.monstres[0];
    m.pv = m.pvMax = 500;
    A.designer(p, 'j0');
    A.degats(p, m.id, 10, DEFS[type].res[0]);
    expect(m.msg).toContain('Peu efficace');
    A.degats(p, m.id, 10, DEFS[type].vul[0]);
    expect(m.msg).toContain('Très efficace');
    expect(de(p, 'Korgun').degats).toBe(5 + 20);
    expect(de(p, 'Korgun').detail[0].attaques.map((x) => x.effets)).toEqual([['res'], ['vul']]);
  });

  it('sans personnage désigné, rien ne bloque : les dégâts sont notés « non attribués »', () => {
    const { p, s } = scene();
    A.degats(p, s.combat!.monstres[0].id, 9, '');
    const st = statistiques(p);
    expect(st.persos.every((x) => x.degats === 0)).toBe(true);
    expect(st.anonyme!.degats).toBe(9);
    expect(st.degats).toBe(9);
  });
});

describe('ennemis tués', () => {
  it('reviennent à celui qui porte le coup fatal, avec le plus fort en tête', () => {
    const { p, s } = scene([{ type: 'fort.essaim', n: 1 }, { type: 'fort.brute', n: 1 }]);
    const [petit, gros] = s.combat!.monstres;
    A.designer(p, 'j0');
    A.degats(p, petit.id, 999, '');
    A.designer(p, 'j1');
    A.horsCombat(p, gros.id);
    expect(s.combat!.monstres.some(vivant)).toBe(false);
    expect(de(p, 'Korgun').tues).toBe(1);
    expect(de(p, 'Korgun').plusFort!.nom).toBe(DEFS['fort.essaim'].nom);
    expect(de(p, 'Mira').tues).toBe(1);
    expect(de(p, 'Mira').plusFort!.xp).toBeGreaterThan(de(p, 'Korgun').plusFort!.xp);
    // Le coup fatal au dernier ennemi reste rangé dans son combat, même si celui-ci vient de se clore.
    expect(p.journal!.filter((f) => f.k === 'tue').every((f) => f.combat === 1 && f.round === 1)).toBe(true);
  });
});

describe('dégâts subis, soins, chutes', () => {
  it("un appui sur une attaque de monstre note le coup, un second le coup critique, un troisième l'efface", () => {
    const { p, s } = scene();
    const m = s.combat!.monstres[0];
    jouerTour(p, s, m);
    const i = m.dernier!.findIndex((l) => l.k === 'atk');
    const l = m.dernier![i];
    if (l.k !== 'atk') throw new Error('pas une attaque');
    // Un jet ordinaire : sur un 20 naturel, l'ordre des appuis s'inverse (voir table.test.ts).
    l.d1 = 10;
    A.pjTouche(p, m.id, false, i, 'j1');
    expect(A.toucheNotee(p, m, false, i, 'j1')).toEqual({ cran: 1, montant: l.degats });
    expect(de(p, 'Mira').subis).toBe(l.degats);
    A.pjTouche(p, m.id, false, i, 'j1');
    expect(de(p, 'Mira').subis).toBe(l.critique);
    A.pjTouche(p, m.id, false, i, 'j1');
    expect(de(p, 'Mira').subis).toBe(0);
    expect(A.toucheNotee(p, m, false, i, 'j1').cran).toBe(0);
  });

  it('une sauvegarde réussie compte pour moitié', () => {
    const { p, s } = scene();
    const m = s.combat!.monstres[0];
    let i = -1;
    for (let t = 0; t < 6 && i < 0; t++) {
      jouerTour(p, s, m);
      i = m.dernier!.findIndex((l) => l.k === 'save' && l.degats > 0 && l.moitie);
    }
    const l = m.dernier![i];
    if (l.k !== 'save') throw new Error('pas une sauvegarde');
    A.pjTouche(p, m.id, false, i, 'j0');
    A.pjTouche(p, m.id, false, i, 'j2');
    A.pjTouche(p, m.id, false, i, 'j2');
    expect(de(p, 'Korgun').subis).toBe(l.degats);
    expect(de(p, 'PJ 3').subis).toBe(Math.floor(l.degats / 2));
  });

  it('la table saisit le reste à la main pour le personnage désigné', () => {
    const { p } = scene();
    A.pjSubit(p, 10);
    A.pjTombe(p);
    expect(p.journal).toHaveLength(0);
    A.designer(p, 'j1');
    A.pjSubit(p, 10, 'piège');
    A.pjSoigne(p, 8);
    A.pjTombe(p);
    A.pjTombe(p);
    const m = de(p, 'Mira');
    expect([m.subis, m.soins, m.ko]).toEqual([10, 8, 2]);
  });
});

describe('résumé', () => {
  it('une patrouille dans la même salle ouvre un nouveau combat', () => {
    const { p, s } = scene([{ type: 'fort.essaim', n: 1 }]);
    A.designer(p, 'j0');
    A.degats(p, s.combat!.monstres[0].id, 999, '');
    A.fouiller(p, 1, 1);
    expect(s.combat!.num).toBe(2);
    A.degats(p, s.combat!.monstres.find(vivant)!.id, 3, '');
    expect(de(p, 'Korgun').detail.map((t) => [t.combat, t.round])).toEqual([[1, 1], [2, 1]]);
  });

  it('se lit en texte, à coller dans le suivi du groupe', () => {
    const { p, s } = scene();
    A.designer(p, 'j0');
    A.degats(p, s.combat!.monstres[0].id, 22, 'feu', { nom: 'Boule de feu' });
    A.degats(p, s.combat!.monstres[1].id, 33, 'feu', { suite: true });
    const t = resume(p, 'Test');
    expect(t).toContain('Korgun (Ludo)');
    expect(t).toContain('Combat 1, tour 1 : 22 + 33 feu (Boule de feu) = 55');
    expect(t).toContain('Dégâts infligés : 55 en 1 attaque (55 par attaque)');
    expect(t).toContain('Max de dégâts en un tour : 55 (combat 1, tour 1)');
    expect(t).not.toContain('par tour)');
  });

  it('une partie enregistrée avant les statistiques se lit sans erreur', () => {
    const { p } = scene();
    delete p.persos;
    delete p.journal;
    expect(statistiques(p)).toEqual({ persos: [], anonyme: null, degats: 0, tours: 1 });
  });
});

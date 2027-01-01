import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { budgetXp } from '../src/moteur/echelle';
import { cibleXp, SORTIES } from '../src/moteur/generation';
import * as A from '../src/moteur/partie';
import type { Partie, Reglages, Salle } from '../src/moteur/types';

const reglages = (r: Partial<Reglages> = {}): Reglages => ({ theme: 'tour', n: 4, niveau: 5, difficulte: 'std', longueur: 'expedition', graine: 'ETAGES', ...r });
/** Mène le groupe jusqu'à une salle, par le plus court chemin, sans jouer les combats. */
function aller(p: Partie, cible: number): void {
  const prec = new Map<number, number>([[p.ici, -1]]);
  const file = [p.ici];
  while (file.length) {
    const id = file.shift()!;
    for (const porte of Object.values(p.salles[id].portes)) if (!prec.has(porte.vers)) (prec.set(porte.vers, id), file.push(porte.vers));
  }
  const chemin: number[] = [];
  for (let id = cible; id !== p.ici; id = prec.get(id)!) chemin.unshift(id);
  for (const id of chemin) {
    const s = A.salleIci(p);
    // Un passage dérobé sur le chemin : on le tient pour trouvé.
    A.revelerPassage(p, SORTIES.find((k) => s.portes[k]?.vers === id)!);
    A.forcerPorte(p, SORTIES.find((k) => s.portes[k]?.vers === id)!);
  }
}
const calme = (p: Partie, effet: string): Salle | undefined => p.salles.find((s) => s.curiosite?.effet === effet);
/** Une partie où cette scène a été tirée, le groupe déjà dans sa salle. */
function devant(theme: string, id: string): { p: Partie; s: Salle } {
  for (let i = 0; i < 80; i++) {
    const p = A.nouvellePartie(reglages({ theme, graine: `${id}${i}` }));
    const s = p.salles.find((x) => x.scene?.id === id);
    if (!s) continue;
    aller(p, s.id);
    return { p, s };
  }
  throw new Error('introuvable');
}
const escorte = (p: Partie): number => A.salleIci(p).combat!.monstres.filter((m) => m.type.endsWith('.essaim')).length;
const auCoeur = (p: Partie): void => aller(p, p.salles.find((s) => s.genre === 'boss')!.id);
/** Une partie où la salle calme voulue existe. */
function partieAvec(effet: string, theme = 'tour'): Partie {
  for (let i = 0; i < 50; i++) {
    const p = A.nouvellePartie(reglages({ theme, graine: `${effet}${i}` }));
    if (calme(p, effet)) return p;
  }
  throw new Error('introuvable');
}

describe('monter et descendre', () => {
  it("on prend l'escalier comme une porte, et on arrive par l'escalier d'en face", () => {
    for (const theme of Object.keys(THEMES)) {
      const p = A.nouvellePartie(reglages({ theme }));
      const F = THEMES[theme].forme;
      const bas = p.salles.find((s) => s.portes[F.sens])!;
      aller(p, bas.id);
      expect(A.aller(p, F.sens)).toBe('ok');
      const haut = A.salleIci(p);
      expect(haut.etage).toBe(bas.etage! + 1);
      expect(p.depuis).toBe(F.sens === 'H' ? 'B' : 'H');
      expect(haut.exploree).toBe(true);
      // Et on peut revenir sur ses pas.
      A.forcerPorte(p, p.depuis!);
      expect(p.ici).toBe(bas.id);
    }
  });

  it('les combats se durcissent du seuil au cœur, sans dépasser 1,2 fois le budget', () => {
    for (const longueur of ['court', 'moyen', 'long', 'expedition'] as const) {
      for (let i = 0; i < 30; i++) {
        const p = A.nouvellePartie(reglages({ theme: 'fort', longueur, graine: `X${i}` }));
        const budget = budgetXp(p.reglages);
        const combats = p.salles.filter((s) => s.genre === 'combat');
        for (const s of combats) {
          expect(cibleXp(p, s)).toBeGreaterThanOrEqual(budget * 0.8);
          expect(cibleXp(p, s)).toBeLessThanOrEqual(budget * 1.2 + 1e-9);
        }
        // Le premier combat reste en dessous du budget, même dans un grand donjon.
        expect(cibleXp(p, combats.sort((a, b) => a.profondeur - b.profondeur)[0])).toBeLessThan(budget);
      }
    }
  });
});

describe('salles calmes', () => {
  it("n'ont ni monstre ni piège, et se fouillent comme les autres", () => {
    const p = partieAvec('reserve');
    const s = calme(p, 'reserve')!;
    aller(p, s.id);
    expect(A.salleIci(p).combat).toBeUndefined();
    expect(s.piege).toBeUndefined();
    expect(s.rencontre).toBeUndefined();
  });

  it('la réserve paie si le test est réussi, une seule fois', () => {
    const p = partieAvec('reserve');
    const s = calme(p, 'reserve')!;
    aller(p, s.id);
    expect(s.curiosite!.or).toBeGreaterThan(0);
    const avant = p.or;
    A.curiosite(p, true);
    expect(p.or).toBe(avant + s.curiosite!.or!);
    expect(s.curiosite!.issue).toContain(`${s.curiosite!.or} po`);
    A.curiosite(p, true);
    expect(p.or).toBe(avant + s.curiosite!.or!);
  });

  it('un test raté ne rapporte rien et ne se retente pas', () => {
    const p = partieAvec('reserve');
    aller(p, calme(p, 'reserve')!.id);
    const avant = p.or;
    A.curiosite(p, false);
    A.curiosite(p, true);
    expect(p.or).toBe(avant);
    expect(calme(p, 'reserve')!.curiosite!.etape).toBe('fini');
  });

  it('le tracé révèle ce niveau et le suivant, pas les autres', () => {
    const p = partieAvec('plan');
    const s = calme(p, 'plan')!;
    aller(p, s.id);
    // Une salle derrière un passage dérobé ne figure sur aucun tracé.
    const ailleurs = p.salles.find((x) => !x.exploree && x.etage === s.etage! + 1 && !Object.values(x.portes).every(A.cachee));
    const loin = p.salles.find((x) => !x.exploree && x.etage! > s.etage! + 1);
    if (ailleurs) expect(A.salleDevinee(p, ailleurs)).toBe(false);
    A.curiosite(p, true);
    expect(A.salleDevinee(p, s)).toBe(true);
    if (ailleurs) expect(A.salleDevinee(p, ailleurs)).toBe(true);
    if (loin) expect(A.salleDevinee(p, loin)).toBe(false);
  });

  it('le savoir apprend un vrai point faible', () => {
    for (const theme of Object.keys(THEMES)) {
      const p = partieAvec('savoir', theme);
      const s = calme(p, 'savoir')!;
      aller(p, s.id);
      A.curiosite(p, true);
      expect(p.connu[`${theme}.${s.curiosite!.cle}`][s.curiosite!.degats!]).toBe('vul');
      expect(s.curiosite!.issue).toContain(s.curiosite!.degats!);
    }
  });

  it("dans un abri, aucune patrouille n'interrompt le repos", () => {
    const p = partieAvec('abri');
    aller(p, calme(p, 'abri')!.id);
    for (let i = 0; i < 3; i++) A.repos(p, undefined, 1);
    expect(p.repos).toBe(3);
    expect(p.patrouilles ?? 0).toBe(0);
    expect(A.salleIci(p).combat).toBeUndefined();
  });
});

describe('scènes', () => {
  it('chaque scène de chaque donjon se joue de bout en bout, quel que soit le choix', () => {
    for (const theme of Object.keys(THEMES)) {
      for (const [id, D] of Object.entries(THEMES[theme].scenes).filter(([, x]) => !x.lieu)) {
        for (let c = -1; c < D.choix.length; c++) {
          const { p, s } = devant(theme, id);
          const or0 = p.or;
          D.sujets.forEach((_, i) => A.sujetScene(p, i, true));
          expect(Object.values(s.scene!.vus).every((v) => v === 'dit')).toBe(true);
          A.choisirScene(p, c);
          expect(s.scene!.etape).toBe('fini');
          expect(s.scene!.issue).toBeTruthy();
          expect(s.scene!.issue).not.toContain('{or}');
          // L'or annoncé est versé ; un écho attend, avec sa somme déjà chiffrée.
          const suites = [...D.sujets.flatMap((x) => x.suites ?? []), ...(D.choix[c]?.suites ?? [])];
          expect(p.or > or0).toBe(suites.some((x) => x.quoi === 'or'));
          expect((p.echos ?? []).length).toBe(suites.filter((x) => x.quoi === 'echo').length);
          for (const e of p.echos ?? []) expect(e.t).not.toContain('{or}');
          // On ne décide qu'une fois.
          const fige = JSON.stringify([p.or, p.echos, s.scene]);
          A.choisirScene(p, 0);
          A.sujetScene(p, 0);
          expect(JSON.stringify([p.or, p.echos, s.scene])).toBe(fige);
          // Puis le cœur et la sortie : rien ne casse, et chaque écho n'arrive qu'une fois.
          auCoeur(p);
          A.sortir(p);
          A.revenir(p);
          A.sortir(p);
          expect((p.echos ?? []).every((e) => e.fait)).toBe(true);
          expect((A.salleIci(p).echos ?? []).length + (p.echosSortie ?? []).length).toBe((p.echos ?? []).length);
        }
      }
    }
  });

  it("un sujet à test raté ne livre pas sa réponse, et ferme le choix qui en dépendait", () => {
    const { p, s } = devant('tour', 'majordome');
    const D = THEMES.tour.scenes.majordome;
    const i = D.choix.findIndex((c) => c.apres !== undefined);
    const sujet = D.choix[i].apres!;
    A.choisirScene(p, i);
    expect(s.scene!.etape).toBe('debut');
    A.sujetScene(p, sujet, false);
    expect(s.scene!.vus[sujet]).toBe('rate');
    A.sujetScene(p, sujet, true);
    expect(s.scene!.vus[sujet]).toBe('rate');
    A.choisirScene(p, i);
    expect(s.scene!.etape).toBe('debut');
    // Réussi, il l'ouvre.
    const autre = devant('tour', 'majordome');
    A.sujetScene(autre.p, sujet, true);
    A.choisirScene(autre.p, i);
    expect(autre.s.scene!.choix).toBe(i);
  });

  it("au cœur, un allié retire un ennemi et un renfort en ajoute un", () => {
    for (const [theme, id, effet] of [['fort', 'chenil', 'allie'], ['saline', 'citerne', 'renfort']] as const) {
      const base = A.nouvellePartie(reglages({ theme }));
      auCoeur(base);
      const { p } = devant(theme, id);
      const D = THEMES[theme].scenes[id];
      A.choisirScene(p, D.choix.findIndex((c) => (c.suites ?? []).some((x) => x.quoi === 'echo' && x.effet === effet)));
      auCoeur(p);
      expect(escorte(p)).toBe(escorte(base) + (effet === 'allie' ? -1 : 1));
      expect(A.salleIci(p).echos).toHaveLength(1);
      expect(A.salleIci(p).echos![0]).toMatch(effet === 'allie' ? /de moins/ : /de plus/);
    }
  });

  it('une scène peut écarter les patrouilles pour de bon', () => {
    const { p } = devant('fort', 'deserteur');
    A.choisirScene(p, THEMES.fort.scenes.deserteur.choix.findIndex((c) => (c.suites ?? []).some((x) => x.quoi === 'paix')));
    for (let i = 0; i < 4; i++) A.repos(p, undefined, 1);
    expect(A.salleIci(p).combat).toBeUndefined();
    expect(p.clef).toBe(true);
  });

  it("ce qu'un choix rapporte plus tard est versé à la sortie, une seule fois", () => {
    const { p } = devant('crypte', 'novice');
    const D = THEMES.crypte.scenes.novice;
    A.choisirScene(p, D.choix.findIndex((c) => (c.suites ?? []).some((x) => x.quoi === 'echo' && x.or)));
    const avant = p.or;
    A.sortir(p);
    const prime = p.or - avant;
    expect(prime).toBeGreaterThan(0);
    expect(p.echosSortie![0]).toContain(`${prime} po`);
    A.revenir(p);
    A.sortir(p);
    expect(p.or).toBe(avant + prime);
    expect(p.echosSortie).toHaveLength(1);
  });

  it('une scène peut donner la clef, le tracé ou un point faible', () => {
    const { p, s } = devant('tour', 'miroirs');
    const D = THEMES.tour.scenes.miroirs;
    A.choisirScene(p, D.choix.findIndex((c) => (c.suites ?? []).some((x) => x.quoi === 'clef')));
    expect(p.clef).toBe(true);
    expect(p.butin.some((o) => o.n === THEMES.tour.clef.n)).toBe(true);
    expect(Object.values(p.connu['tour.boss'] ?? {})).toContain('vul');
    expect(s.scene!.issue).toContain('point faible');
    const autre = devant('fort', 'deserteur');
    A.choisirScene(autre.p, THEMES.fort.scenes.deserteur.choix.findIndex((c) => (c.suites ?? []).some((x) => x.quoi === 'plan')));
    expect(A.salleDevinee(autre.p, autre.s)).toBe(true);
  });
});

describe('donjons étalés', () => {
  const partie = (theme: string, longueur: 'moyen' | 'long' | 'expedition', g: number) => A.nouvellePartie({ theme, n: 6, niveau: 5, difficulte: 'std', longueur, graine: `ETALE${g}` });
  const surLeNiveau = (s: { portes: object }) => Object.keys(s.portes).filter((k) => k !== 'H' && k !== 'B').length;

  it("le premier niveau du temple et de la forteresse s'étale en étoile : une entrée, un carrefour, des branches inégales", () => {
    for (const theme of ['temple', 'fort']) {
      let inegales = 0;
      for (const longueur of ['moyen', 'long', 'expedition'] as const) {
        for (let g = 0; g < 40; g++) {
          const p = partie(theme, longueur, g);
          const premier = p.salles.filter((s) => (s.etage ?? 0) === 0);
          const ailleurs = p.salles.filter((s) => (s.etage ?? 0) > 0);
          const ou = `${theme} ${longueur} ${g}`;
          // La moitié du donjon, ou presque, est au premier niveau ; en expédition, deux salles sur trois.
          expect(premier.length, ou).toBeGreaterThanOrEqual(Math.floor(p.salles.length / 2) - 1);
          if (longueur === 'expedition') {
            expect(p.salles, ou).toHaveLength(21);
            expect(premier.length, ou).toBeGreaterThanOrEqual(13);
            expect(ailleurs.length, ou).toBeLessThanOrEqual(8);
          }
          // L'entrée n'a qu'une porte, et elle donne sur un carrefour à quatre portes.
          expect(surLeNiveau(p.salles[0]), ou).toBe(1);
          const carrefour = p.salles[Object.values(p.salles[0].portes)[0]!.vers];
          expect(surLeNiveau(carrefour), ou).toBe(4);
          // Trois branches partent du carrefour : on compte les salles de chacune.
          const tailles = Object.values(carrefour.portes)
            .map((q) => p.salles[q!.vers])
            .filter((s) => s.id !== 0 && (s.etage ?? 0) === 0)
            .map((racine) => {
              const vues = new Set([carrefour.id, racine.id]);
              const file = [racine];
              while (file.length) for (const q of Object.values(file.shift()!.portes)) if (!vues.has(q!.vers) && (p.salles[q!.vers].etage ?? 0) === 0) (vues.add(q!.vers), file.push(p.salles[q!.vers]));
              return vues.size - 1;
            });
          expect(tailles, ou).toHaveLength(3);
          if (longueur === 'expedition' && Math.max(...tailles) - Math.min(...tailles) >= 2) inegales++;
        }
      }
      // Les branches ne se ressemblent pas : dans la plupart des expéditions, la plus longue dépasse la plus courte de deux salles ou plus.
      expect(inegales, theme).toBeGreaterThanOrEqual(28);
    }
  });

  it("une expédition étalée a sept salles de passage, toutes au premier niveau, et garde le même contenu qu'avant", () => {
    for (const theme of ['temple', 'fort']) {
      for (let g = 0; g < 40; g++) {
        const p = partie(theme, 'expedition', g);
        const vides = p.salles.filter((s) => s.genre === 'vide');
        expect(vides).toHaveLength(7);
        expect(vides.every((s) => (s.etage ?? 0) === 0)).toBe(true);
        expect(new Set(vides.map((s) => s.nom)).size).toBe(7);
        for (const s of vides) expect(s.nom.length * s.texte.length).toBeGreaterThan(0);
        const compte = (genre: string) => p.salles.filter((s) => s.genre === genre).length;
        expect([compte('rencontre'), compte('piege'), compte('boss'), compte('entree')]).toEqual([2, 2, 1, 1]);
        expect(compte('combat') + compte('calme')).toBe(8);
        // Le contenu ne se tasse pas au fond : deux combats au moins au premier niveau en plus de celui de l'entrée éventuelle, un seul dans l'enfilade finale.
        const fin = Math.max(...p.salles.map((s) => s.etage ?? 0));
        expect(p.salles.filter((s) => (s.etage ?? 0) === 0 && s.genre === 'combat').length, `${theme} ${g}`).toBeGreaterThanOrEqual(2);
        expect(p.salles.filter((s) => (s.etage ?? 0) === fin && s.genre === 'combat').length, `${theme} ${g}`).toBeLessThanOrEqual(1);
        // Aucun escalier à moins de trois portes de l'entrée.
        for (const s of p.salles.filter((x) => (x.etage ?? 0) === 0 && (x.portes.H || x.portes.B))) expect(s.profondeur, `${theme} ${g}`).toBeGreaterThanOrEqual(3);
      }
      // Les salles de passage ne s'enfilent pas : trois à la file reste l'exception.
      let files = 0;
      for (let g = 0; g < 100; g++) {
        const p = partie(theme, 'expedition', 100 + g);
        const voisines = (s: Salle) => (['N', 'E', 'S', 'O'] as const).filter((k) => s.portes[k]).map((k) => p.salles[s.portes[k]!.vers]);
        if (p.salles.some((b) => b.genre === 'vide' && voisines(b).filter((x) => x.genre === 'vide').length >= 2)) files++;
      }
      expect(files, theme).toBeLessThanOrEqual(12);
      {
      }
      // Les autres longueurs, et les autres donjons, n'en ont pas.
      expect(partie(theme, 'long', 1).salles.some((s) => s.genre === 'vide')).toBe(false);
    }
    expect(partie('saline', 'expedition', 1).salles).toHaveLength(14);
  });

  it('le dernier niveau est court, et le cœur est au bout', () => {
    for (const theme of ['temple', 'fort']) {
      for (let g = 0; g < 40; g++) {
        const p = partie(theme, 'expedition', g);
        const fin = Math.max(...p.salles.map((s) => s.etage ?? 0));
        const dernier = p.salles.filter((s) => (s.etage ?? 0) === fin);
        expect(dernier).toHaveLength(3);
        // Une enfilade : un seul escalier y mène, chaque salle n'a que deux voisines au plus, et le cœur est au bout.
        expect(dernier.filter((s) => s.portes.H || s.portes.B)).toHaveLength(1);
        for (const s of dernier) expect(surLeNiveau(s)).toBeLessThanOrEqual(2);
        const coeur = dernier.find((s) => s.genre === 'boss')!;
        expect(surLeNiveau(coeur)).toBe(1);
        expect(coeur.portes.H ?? coeur.portes.B).toBeUndefined();
      }
    }
  });
});

describe('salles de passage', () => {
  it('leurs noms ne doublent aucun autre lieu du donjon', () => {
    for (const id of ['temple', 'fort']) {
      const T = THEMES[id];
      const noms = [...T.salles.map((x) => x.n), ...(T.vides ?? []).map((x) => x.n), ...Object.values(T.scenes).map((x) => x.n), ...Object.values(T.curiosites).map((x) => x.n), T.coeur.n].filter(Boolean);
      expect(new Set(noms).size, id).toBe(noms.length);
      expect((T.vides ?? []).length).toBeGreaterThanOrEqual(8);
    }
  });
});

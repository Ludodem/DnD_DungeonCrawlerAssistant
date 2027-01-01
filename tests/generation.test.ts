import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { casesDesPortes, DIRS, estEscalier, generer, nbSalles, PLANS, praticable, zoneEn } from '../src/moteur/generation';
import type { Dir, Reglages, Salle } from '../src/moteur/types';

const reglages = (theme: string, graine: string, longueur: Reglages['longueur']): Reglages => ({ theme, n: 4, niveau: 5, difficulte: 'std', longueur, graine });
const THEMES_IDS = Object.keys(THEMES);
const LONGUEURS = ['court', 'moyen', 'long', 'expedition'] as const;

describe('génération du donjon', () => {
  it('propose cinq thèmes, chacun complet', () => {
    expect(THEMES_IDS).toHaveLength(5);
    for (const t of Object.values(THEMES)) {
      expect(t.salles.length).toBeGreaterThanOrEqual(8);
      // Les neuf châssis ordinaires, plus les gardiens du thème s'il en a : ceux-là ne servent qu'à leurs propres combats.
      const gardiens = Object.values(t.gardes ?? {}).flatMap((g) => g.map(([id]) => id));
      expect(Object.keys(t.defs).filter((id) => !gardiens.includes(id)).sort()).toEqual(['boss', 'brute', 'essaim', 'gardien', 'lanceur', 'leurre', 'lourd', 'meute', 'tireur']);
      for (const id of gardiens) expect(t.defs[id]).toBeDefined();
      for (const role of Object.keys(t.gardes ?? {})) expect(t.speciaux[role]).toBeDefined();
      expect(Object.keys(t.pieges)).toHaveLength(3);
      // Chaque relief, de la salle nue à la salle très construite, a au moins deux types de salle qui l'acceptent.
      for (const relief of [0, 1, 2, 3]) expect(t.salles.filter((s) => s.plans.some((pl) => PLANS[pl] === relief)).length).toBeGreaterThanOrEqual(2);
      for (const s of t.salles) for (const pl of s.plans) expect(PLANS[pl]).toBeDefined();
      expect(PLANS[t.coeur.plan]).toBeDefined();
      // Les indices donnés par les rencontres désignent une vraie faiblesse.
      expect(t.defs[t.rescape.indice.chassis].vul).toContain(t.rescape.indice.degats);
      expect(t.defs[t.gardien.indice.chassis].vul).toContain(t.gardien.indice.degats);
      // Les salles calmes : une par effet, chacune avec son nom, et un test pour toutes sauf l'abri.
      expect(Object.keys(t.curiosites).sort()).toEqual(['abri', 'plan', 'reserve', 'savoir']);
      for (const [effet, c] of Object.entries(t.curiosites)) {
        expect(c.n && c.t && c.reussite).toBeTruthy();
        expect(Boolean(c.test)).toBe(effet !== 'abri');
        expect(t.salles.some((s) => s.n === c.n)).toBe(false);
      }
      expect(t.forme.l * t.forme.h).toBeGreaterThanOrEqual(t.forme.parEtage + 1);
      // Les scènes : de quoi questionner, un sujet au moins derrière un test, et de vrais choix.
      expect(Object.values(t.scenes).filter((x) => !x.lieu).length).toBeGreaterThanOrEqual(2);
      const noms = [...t.salles.map((s) => s.n), ...Object.values(t.curiosites).map((c) => c.n), ...Object.values(t.scenes).map((s) => s.n)];
      expect(new Set(noms).size).toBe(noms.length);
      // Une scène attachée à l'entrée est une chose à étudier : des sujets, pas de choix.
      for (const D of Object.values(t.scenes).filter((x) => x.lieu)) {
        expect(D.choix).toHaveLength(0);
        expect(D.sujets.length).toBeGreaterThanOrEqual(2);
        for (const s of D.sujets) expect(Boolean(s.test)).toBe(Boolean(s.rate));
      }
      for (const D of Object.values(t.scenes).filter((x) => !x.lieu)) {
        expect(D.sujets.length).toBeGreaterThanOrEqual(3);
        expect(D.choix.length).toBeGreaterThanOrEqual(3);
        expect(D.sujets.some((s) => s.test)).toBe(true);
        for (const s of D.sujets) {
          expect(Boolean(s.test)).toBe(Boolean(s.rate));
          if (s.test) expect(s.dd).toBeGreaterThanOrEqual(10);
        }
        for (const c of D.choix) {
          // Un choix qui dépend d'un sujet dépend d'un sujet à test, et il en reste toujours deux sans condition.
          if (c.apres !== undefined) expect(D.sujets[c.apres].test).toBeTruthy();
          // Une somme annoncée est une somme versée, tout de suite ou plus tard.
          expect(c.issue.includes('{or}')).toBe((c.suites ?? []).some((x) => x.quoi === 'or'));
        }
        expect(D.choix.filter((c) => c.apres === undefined).length).toBeGreaterThanOrEqual(2);
        for (const x of [...D.choix, ...D.sujets].flatMap((c) => c.suites ?? [])) {
          if (x.quoi === 'savoir' && x.cle) expect(t.defs[x.cle].vul).toContain(x.degats);
          if (x.quoi === 'echo') expect(x.t.includes('{or}')).toBe(Boolean(x.or));
          // Un allié ou un renfort ne se présente qu'au cœur.
          if (x.quoi === 'echo' && x.effet) expect(x.ou).toBe('coeur');
        }
      }
    }
  });

  it('range les salles à leur niveau : celles du seuil près de l\'entrée, celles du fond près du cœur', () => {
    for (const theme of THEMES_IDS) {
      const t = THEMES[theme];
      const place = new Map<string, string | undefined>([...t.salles, ...Object.values(t.curiosites), ...Object.values(t.scenes)].map((s) => [s.n, s.ou]));
      for (const longueur of ['moyen', 'long', 'expedition'] as const) {
        const somme = { seuil: 0, fond: 0 };
        const nb = { seuil: 0, fond: 0 };
        let deplacees = 0;
        for (let i = 0; i < 150; i++) {
          const salles = generer(reglages(theme, `N${i}`, longueur));
          const dernier = Math.max(...salles.map((s) => s.etage!));
          for (const s of salles) {
            const ou = place.get(s.nom) as 'seuil' | 'fond' | undefined;
            if (!ou) continue;
            somme[ou] += s.etage! / dernier;
            nb[ou]++;
            if ((ou === 'seuil' && s.etage === dernier) || (ou === 'fond' && s.etage === 0)) deplacees++;
          }
        }
        // En moyenne, les unes sont nettement plus près de l'entrée que les autres, et très peu sont à contresens.
        expect(somme.seuil / nb.seuil).toBeLessThan(somme.fond / nb.fond - 0.3);
        expect(deplacees / (nb.seuil + nb.fond)).toBeLessThan(0.12);
      }
    }
  });

  it('empile des niveaux reliés par des escaliers, le cœur au dernier', () => {
    for (const theme of THEMES_IDS) {
      const F = THEMES[theme].forme;
      for (const longueur of LONGUEURS) {
        for (let i = 0; i < 120; i++) {
          const salles = generer(reglages(theme, `E${i}`, longueur));
          const dernier = Math.max(...salles.map((s) => s.etage!));
          expect(dernier).toBeGreaterThanOrEqual(1);
          expect(dernier).toBeLessThan(F.max);
          expect(salles[0].etage).toBe(0);
          expect(salles.find((s) => s.genre === 'boss')!.etage).toBe(dernier);
          for (let e = 0; e <= dernier; e++) {
            const niveau = salles.filter((s) => s.etage === e);
            // Chaque niveau tient dans sa grille, sans deux salles au même endroit, et a au moins un escalier vers le suivant.
            expect(niveau.length).toBeGreaterThanOrEqual(2);
            expect(new Set(niveau.map((s) => `${s.x},${s.y}`)).size).toBe(niveau.length);
            for (const s of niveau) expect(s.x >= 0 && s.y >= 0 && s.x < F.l && s.y < F.h).toBe(true);
            if (e < dernier) expect(niveau.some((s) => s.portes[F.sens])).toBe(true);
          }
          for (const s of salles) {
            for (const k of Object.keys(s.portes) as Dir[]) {
              const t = salles[s.portes[k]!.vers];
              // Une porte mène à la salle voisine du même niveau ; un escalier, à la salle du dessus ou du dessous, à la même place.
              if (estEscalier(k)) {
                expect(t.etage).toBe(s.etage! + (k === F.sens ? 1 : -1));
                expect([t.x, t.y]).toEqual([s.x, s.y]);
                expect(s.portes[k]!.verrou).toBe(false);
              } else {
                expect(t.etage).toBe(s.etage);
                expect([t.x, t.y]).toEqual([s.x + DIRS[k].dx, s.y + DIRS[k].dy]);
              }
            }
            // La description signale l'escalier.
            if (s.portes[F.sens]) expect(s.texte).toContain(F.suite);
            if (s.portes[DIRS[F.sens].o]) expect(s.texte).toContain(F.retour);
          }
        }
      }
    }
    // La tour est étroite et haute : deux à quatre salles par étage.
    for (let i = 0; i < 120; i++) {
      const salles = generer(reglages('tour', `H${i}`, 'expedition'));
      const etages = Math.max(...salles.map((s) => s.etage!)) + 1;
      expect(etages).toBeGreaterThanOrEqual(4);
      for (let e = 0; e < etages; e++) expect(salles.filter((s) => s.etage === e).length).toBeLessThanOrEqual(4);
    }
  });

  it("dose le contenu selon la longueur : six combats et trois salles calmes pour l'expédition", () => {
    const attendu = { court: [2, 0], moyen: [3, 1], long: [4, 2], expedition: [5, 3] } as const;
    for (const theme of THEMES_IDS) {
      for (const longueur of LONGUEURS) {
        for (let i = 0; i < 60; i++) {
          const salles = generer(reglages(theme, `C${i}`, longueur));
          const calmes = salles.filter((s) => s.genre === 'calme');
          // Un donjon où l'on se bat dès l'entrée y joue un de ses combats, et ouvre sur une salle calme de plus : celle du seuil.
          const seuil = THEMES[theme].chauffe ? 1 : 0;
          expect(salles.filter((s) => s.genre === 'combat')).toHaveLength(attendu[longueur][0] - seuil);
          expect(calmes).toHaveLength(attendu[longueur][1] + seuil);
          // Une salle calme est une scène ou une curiosité, jamais deux fois la même ; les scènes passent d'abord.
          const scenes = calmes.filter((s) => s.scene);
          const curieuses = calmes.filter((s) => s.curiosite);
          expect(scenes.length + curieuses.length).toBe(calmes.length);
          expect(scenes).toHaveLength({ court: 0, moyen: 1, long: 1, expedition: 2 }[longueur] + seuil);
          expect(new Set(scenes.map((s) => s.scene!.id)).size).toBe(scenes.length);
          expect(new Set(curieuses.map((s) => s.curiosite!.effet)).size).toBe(curieuses.length);
          for (const s of scenes) {
            const D = THEMES[theme].scenes[s.scene!.id];
            expect(s.nom).toBe(D.n);
            expect(s.texte.startsWith(D.t)).toBe(true);
            expect(s.scene!.etape).toBe('debut');
          }
          for (const s of curieuses) {
            expect(s.abri === true).toBe(s.curiosite!.effet === 'abri');
            expect(s.curiosite!.etape).toBe(s.curiosite!.effet === 'abri' ? 'fini' : 'debut');
            if (s.curiosite!.effet === 'savoir') expect(THEMES[theme].defs[s.curiosite!.cle!].vul).toContain(s.curiosite!.degats);
          }
          // Deux pièges dans le même donjon ne sont pas le même.
          const pieges = salles.filter((s) => s.piege).map((s) => s.piege!.id);
          expect(new Set(pieges).size).toBe(pieges.length);
        }
      }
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
          expect(salles).toHaveLength(nbSalles(THEMES[theme], longueur));
          expect(salles[0].genre).toBe('entree');
          expect(salles.filter((s) => s.genre === 'boss')).toHaveLength(1);
          // Deux combats au moins avant le cœur, en comptant celui de l'entrée quand on s'y bat.
          expect(salles.filter((s) => s.genre === 'combat').length + (THEMES[theme].chauffe ? 1 : 0)).toBeGreaterThanOrEqual(2);
          // Pas deux salles du même nom dans un donjon.
          expect(new Set(salles.map((s) => s.nom)).size).toBe(salles.length);

          const vues = new Set([0]);
          const file = [0];
          while (file.length) for (const p of Object.values(salles[file.shift()!].portes)) if (!vues.has(p.vers)) (vues.add(p.vers), file.push(p.vers));
          expect(vues.size).toBe(salles.length);

          for (const s of salles) {
            expect(s.texte.length).toBeGreaterThan(40);
            if (s.genre === 'combat') expect(s.gabarit).toBeTruthy();
            if (s.portes.H && s.portes.B) expect(s.portes.H.pos).not.toBe(s.portes.B.pos);
            for (const k of Object.keys(s.portes) as Dir[]) {
              const p = s.portes[k]!;
              const mur = k === 'N' || k === 'S' ? s.l : s.h;
              // Une porte ne touche pas un angle ; un escalier en occupe un, et deux escaliers n'ont pas le même.
              if (estEscalier(k)) expect([0, 1, 2, 3]).toContain(p.pos);
              else {
                expect(p.pos).toBeGreaterThanOrEqual(1);
                expect(p.pos).toBeLessThanOrEqual(mur - 2);
              }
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
          // Jamais plus de deux salles construites hors du cœur (trois pour l'expédition), et toujours au moins une salle simple.
          expect(fortes).toBeLessThanOrEqual(longueur === 'expedition' ? 3 : 2);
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

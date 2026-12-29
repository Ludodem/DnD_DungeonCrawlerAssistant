import { describe, expect, it } from 'vitest';
import { vivant } from '../src/moteur/combat';
import * as A from '../src/moteur/partie';
import type { Dir, Partie, Reglages } from '../src/moteur/types';

/** Le prochain pas vers la salle inexplorée la plus proche, en passant par les salles connues. */
function prochainPas(p: Partie): Dir | null {
  const file: { id: number; premier: Dir | null }[] = [{ id: p.ici, premier: null }];
  const vues = new Set([p.ici]);
  while (file.length) {
    const { id, premier } = file.shift()!;
    for (const k of Object.keys(p.salles[id].portes) as Dir[]) {
      const vers = p.salles[id].portes[k]!.vers;
      if (vues.has(vers)) continue;
      vues.add(vers);
      if (!p.salles[vers].exploree) return premier ?? k;
      file.push({ id: vers, premier: premier ?? k });
    }
  }
  return null;
}

/** Joue un donjon entier comme le ferait une table pressée. */
function jouer(reglages: Reglages, attaquerLePeseur = false): Partie {
  const p = A.nouvellePartie(reglages);
  for (let pas = 0; pas < 400; pas++) {
    const s = A.salleIci(p);
    if (s.combat && !s.combat.fini) {
      for (const m of s.combat.monstres.filter(vivant)) A.tourMonstre(p, m.id);
      A.roundSuivant(p);
      for (const m of s.combat.monstres.filter(vivant)) A.degats(p, m.id, 60, pas % 2 ? 'contondant' : '');
      continue;
    }
    if (s.piege?.etape === 'question') A.piegePerception(p, pas % 2 ? 5 : 25);
    else if (s.piege?.etape === 'vu') A.piegeRate(p);
    else if (s.piege?.etape === 'declenche') A.piegeRegle(p);
    else if (s.rencontre?.etape === 'debut') {
      if (s.rencontre.id === 'gardien' && attaquerLePeseur) A.rencontre(p, 'attaquer');
      else if (s.rencontre.id === 'gardien' && !s.rencontre.tente) A.rencontre(p, 'rate');
      else A.rencontre(p, s.rencontre.id === 'gardien' ? 'payer' : 'reussi');
    } else if (!s.fouillee && s.genre !== 'entree' && s.genre !== 'boss') A.fouiller(p, 17, 6);
    else {
      const k = prochainPas(p);
      if (!k) break;
      if (A.aller(p, k) === 'verrou') A.forcerPorte(p, k);
    }
  }
  return p;
}

describe('une partie complète', () => {
  const cas: Reglages[] = [
    { theme: 'saline', n: 4, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'SEL-1234' },
    { theme: 'fort', n: 8, niveau: 6, difficulte: 'rude', longueur: 'long', graine: 'PUITS-77' },
    { theme: 'tour', n: 2, niveau: 1, difficulte: 'doux', longueur: 'court', graine: 'A' },
    { theme: 'crypte', n: 5, niveau: 10, difficulte: 'std', longueur: 'long', graine: 'GEMME-9' },
  ];
  for (const r of cas) {
    it(`${r.theme}, ${r.n} PJ niveau ${r.niveau}, ${r.longueur} : le groupe explore tout et gagne`, () => {
      const p = jouer(r, r.n === 8);
      expect(p.salles.every((s) => s.exploree)).toBe(true);
      expect(p.gagne).toBe(true);
      expect(p.or).toBeGreaterThan(0);
      // La sauvegarde est du JSON pur : elle survit à un aller-retour.
      expect(JSON.parse(JSON.stringify(p))).toEqual(p);
    });
  }

  it("ne dépasse jamais 9 pions à l'ouverture d'un combat, même à 8 joueurs", () => {
    const p = jouer({ theme: 'fort', n: 8, niveau: 6, difficulte: 'rude', longueur: 'long', graine: 'PUITS-77' });
    for (const s of p.salles) if (s.genre === 'combat') expect(s.combat!.monstres.length).toBeLessThanOrEqual(9);
  });

  it("l'entrée n'a jamais de porte verrouillée", () => {
    for (let i = 0; i < 50; i++) {
      const p = A.nouvellePartie({ theme: 'crypte', n: 4, niveau: 5, difficulte: 'std', longueur: 'long', graine: `V${i}` });
      expect(Object.values(p.salles[0].portes).some((porte) => porte.verrou)).toBe(false);
    }
  });

  it('une porte verrouillée arrête le groupe sans clef, et la clef ouvre les deux côtés', () => {
    let vus = 0;
    for (let i = 0; i < 80 && vus < 5; i++) {
      const p = A.nouvellePartie({ theme: 'crypte', n: 4, niveau: 5, difficulte: 'std', longueur: 'long', graine: `V${i}` });
      const s = p.salles.find((x) => Object.values(x.portes).some((porte) => porte.verrou));
      if (!s) continue;
      vus++;
      const k = (Object.keys(s.portes) as Dir[]).find((d) => s.portes[d]!.verrou)!;
      const vers = s.portes[k]!.vers;
      p.ici = s.id;
      expect(A.aller(p, k)).toBe('verrou');
      expect(p.ici).toBe(s.id);
      p.clef = true;
      expect(A.aller(p, k)).toBe('ok');
      expect(p.ici).toBe(vers);
      expect(s.portes[k]!.verrou).toBe(false);
      expect(Object.values(p.salles[vers].portes).some((porte) => porte.vers === s.id && porte.verrou)).toBe(false);
    }
    expect(vus).toBeGreaterThan(0);
  });
});

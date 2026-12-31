import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/contenu';
import { compteRendu, nomDuFichier } from '../src/lib/compteRendu';
import { SORTIES } from '../src/moteur/generation';
import * as A from '../src/moteur/partie';
import type { Partie, Reglages } from '../src/moteur/types';

const reglages = (r: Partial<Reglages> = {}): Reglages => ({ theme: 'temple', n: 6, niveau: 5, difficulte: 'std', longueur: 'expedition', graine: 'TRACE', ...r });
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
    A.forcerPorte(p, SORTIES.find((k) => s.portes[k]?.vers === id)!);
  }
}
/** Joue chaque salle du donjon : combats gagnés, scènes tranchées, rencontres réussies, tout ramassé. */
function toutJouer(p: Partie): void {
  for (const s of p.salles) {
    aller(p, s.id);
    for (const m of s.combat?.monstres ?? []) Object.assign(m, { pv: 0, mort: true });
    if (s.scene) {
      const D = THEMES[p.reglages.theme].scenes[s.scene.id];
      D.sujets.forEach((_, i) => A.sujetScene(p, i, i % 2 === 0));
      A.choisirScene(p, 0);
    }
    if (s.rencontre) A.rencontre(p, s.rencontre.id === 'rescape' ? 'reussi' : 'payer');
    if (s.curiosite) A.curiosite(p, true);
    if (s.piece) {
      A.etudierPiece(p, true);
      A.prendrePiece(p);
    }
    if (s.corps) A.fouillerCorps(p);
  }
}
const visible = (html: string): string => html.slice(0, html.indexOf('<script type="application/json"'));

describe('compte rendu de la partie', () => {
  it('raconte toute une partie, dans chaque donjon, sans trou ni texte brut', () => {
    for (const theme of Object.keys(THEMES)) {
      const p = A.nouvellePartie(reglages({ theme }), [{ nom: 'Korgun', joueur: 'Ludo' }, { nom: 'Lyra' }]);
      toutJouer(p);
      aller(p, p.salles.find((s) => s.genre === 'boss')!.id);
      if (THEMES[theme].rite) A.accomplirRite(p, ['serment'], 'Lyra');
      A.sortir(p);
      const html = compteRendu(p, '1er janvier 2027');
      const vu = visible(html);
      expect(html.startsWith('<!doctype html>')).toBe(true);
      expect(vu).toContain(THEMES[theme].titre);
      expect(vu).toContain('1er janvier 2027');
      expect(vu).toContain('Korgun (Ludo)');
      for (const mauvais of ['undefined', '[object', '{or}', '{qui}', 'NaN']) expect(vu, `${theme} : ${mauvais}`).not.toContain(mauvais);
      // Chaque salle y est, avec son numéro de visite, et ce qui s'y est décidé.
      for (const s of p.salles) expect(vu).toContain(`${s.ordre}. `);
      for (const s of p.salles.filter((x) => x.scene?.issue)) expect(vu).toContain('Décision :');
      for (const s of p.salles.filter((x) => x.rencontre)) expect(vu).toContain(THEMES[theme][s.rencontre!.id].titre.replace(/ ([;:!?])/g, '\u00a0$1'));
      expect((vu.match(/<b>Combat/g) ?? []).length).toBe(p.salles.filter((x) => x.combat).length);
      if (THEMES[theme].rite) {
        expect(vu).toContain('Le rite');
        expect(vu).toContain('Après votre passage');
        expect(vu).toContain('Lieu béni');
      }
      // La partie entière est jointe, intacte.
      const joint = /<script type="application\/json" id="partie">(.*)<\/script>/s.exec(html)![1];
      expect(JSON.parse(joint)).toEqual(JSON.parse(JSON.stringify(p)));
    }
  });

  it("ne montre que ce que le groupe a vu : un donjon quitté en route ne livre pas le reste", () => {
    const p = A.nouvellePartie(reglages());
    const vues = [p.salles[0], p.salles[Object.values(p.salles[0].portes)[0].vers]];
    aller(p, vues[1].id);
    A.sortir(p);
    const vu = visible(compteRendu(p, '1er janvier 2027'));
    for (const s of vues) expect(vu).toContain(s.nom);
    for (const s of p.salles.filter((x) => !x.exploree)) {
      expect(vu).not.toContain(`>${s.ordre}. ${s.nom}`);
      // Ni son nom, ni ce qu'on y trouve.
      if (!vues.some((v) => v.nom === s.nom)) expect(vu).not.toContain(s.nom);
    }
    const R = THEMES.temple.rite!;
    for (const piece of R.pieces) expect(vu).not.toContain(piece.t);
    expect(vu).not.toContain(THEMES.temple.defs.boss.nom);
    expect(vu).toContain("Le rite n’a pas été accompli");
  });

  it('une page inoffensive : ce que la table a saisi ne peut pas y glisser de balise', () => {
    const p = A.nouvellePartie(reglages({ graine: '<b>x' }), [{ nom: '<script>alert(1)</script>' }]);
    A.sortir(p);
    const html = compteRendu(p, 'aujourd’hui');
    expect(visible(html)).not.toContain('<script>alert');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(nomDuFichier(p, '1er janvier 2027')).toBe('La Souche-Mere 1er janvier 2027.html');
  });
});

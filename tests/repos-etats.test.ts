import { describe, expect, it } from 'vitest';
import { DEFS } from '../src/contenu';
import { lancerCombat } from '../src/moteur/combat';
import { ETATS, etatsDans, phrasesDe } from '../src/moteur/etats';
import * as A from '../src/moteur/partie';
import type { Ligne, Partie, Salle } from '../src/moteur/types';

function partie(): { p: Partie; s: Salle } {
  const p = A.nouvellePartie({ theme: 'fort', n: 3, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'REPOS' }, [{ nom: 'Korgun' }, { nom: 'Mira' }, { nom: 'Tob' }]);
  return { p, s: p.salles[0] };
}

describe('repos court', () => {
  it('se passe sans alerte quatre fois sur six', () => {
    for (const d6 of [3, 4, 5, 6]) {
      const { p, s } = partie();
      A.repos(p, undefined, d6);
      expect(s.combat).toBeUndefined();
      expect(p.repos).toBe(1);
      expect(p.annonce).toContain('Repos court accompli');
    }
  });

  it("est interrompu deux fois sur six : le repos est perdu, et sans guetteur le groupe est surpris", () => {
    for (const d6 of [1, 2]) {
      const { p, s } = partie();
      A.repos(p, undefined, d6);
      expect(s.combat!.fini).toBe(false);
      expect(s.combat!.monstres.length).toBeLessThanOrEqual(5);
      expect(s.combat!.surprise).toBe(true);
      expect(p.repos ?? 0).toBe(0);
      expect(p.annonce).toContain('interrompt votre repos');
      expect(p.annonce).toContain('surpris');
      expect(p.annonce).toContain('porte');
      expect(p.patrouilles).toBe(1);
    }
  });

  it("un guetteur attentif évite la surprise, un guetteur distrait non", () => {
    const a = partie();
    A.repos(a.p, A.ddPerception(a.p), 1);
    expect(a.s.combat!.surprise).toBe(false);
    expect(a.p.annonce).toContain('pas de surprise');
    const b = partie();
    A.repos(b.p, A.ddPerception(b.p) - 1, 1);
    expect(b.s.combat!.surprise).toBe(true);
  });

  it("partage le plafond de patrouilles avec les fouilles, et ne se prend pas en plein combat", () => {
    const { p, s } = partie();
    p.patrouilles = A.MAX_PATROUILLES;
    A.repos(p, undefined, 1);
    expect(s.combat).toBeUndefined();
    expect(p.repos).toBe(1);
    lancerCombat(p, s, [{ type: 'fort.essaim', n: 1 }]);
    A.repos(p, undefined, 6);
    expect(p.repos).toBe(1);
  });
});

describe('états reconnus', () => {
  it('lit les états dans le texte d\'une attaque, au masculin comme au féminin', () => {
    expect(etatsDans('la cible est Empoisonnée pendant 1 minute')).toEqual(['Empoisonné']);
    expect(etatsDans('À terre et Entravé jusqu\'à la fin de son prochain tour')).toEqual(['À terre', 'Entravé']);
    expect(etatsDans('la cible est Agrippée (évasion DD 12)')).toEqual(['Agrippé']);
    expect(etatsDans('aucun effet')).toEqual([]);
    expect(ETATS).toContain('Paralysé');
    // Du texte d'une attaque, on ne garde pour le rappel que la phrase qui parle de l'état.
    expect(phrasesDe('Avantage si un allié est adjacent. Si elle touche : sauvegarde de Force DD 13, sinon la cible est À terre.', 'À terre')).toBe('Si elle touche : sauvegarde de Force DD 13, sinon la cible est À terre.');
    expect(phrasesDe('Empoisonnée pendant 1 minute', 'Empoisonné')).toBe('Empoisonnée pendant 1 minute');
  });
});

describe('états des personnages', () => {
  /** Un monstre dont le dernier tour contient les lignes voulues. */
  function avec(lignes: Ligne[]) {
    const { p, s } = partie();
    lancerCombat(p, s, [{ type: 'fort.lourd', n: 1 }]);
    const m = s.combat!.monstres[0];
    m.dernier = lignes;
    return { p, m };
  }
  const sauvegarde = (degats: number, echec: string): Ligne => ({ k: 'save', nom: 'Souffle', zone: 'un cône', carac: 'Constitution', dd: 13, degats, type: 'poison', echec, moitie: true });
  const noms = (p: Partie, pj: string) => (p.etats?.[pj] ?? []).map((e) => e.nom);

  it("un échec à une sauvegarde pose l'état, une réussite non", () => {
    const { p, m } = avec([sauvegarde(12, 'la cible est Empoisonnée pendant 1 minute')]);
    A.pjTouche(p, m.id, false, 0, 'j0');
    expect(noms(p, 'j0')).toEqual(['Empoisonné']);
    expect(p.etats!.j0[0].source).toBe(m.label);
    expect(p.etats!.j0[0].detail).toContain('1 minute');
    // Second appui : sauvegarde réussie, moitié des dégâts et pas d'état.
    A.pjTouche(p, m.id, false, 0, 'j0');
    expect(noms(p, 'j0')).toEqual([]);
    // Troisième appui : plus rien.
    A.pjTouche(p, m.id, false, 0, 'j0');
    expect(A.toucheNotee(p, m, false, 0, 'j0').cran).toBe(0);
  });

  it('une sauvegarde sans dégâts se note quand même, pour son état', () => {
    const { p, m } = avec([sauvegarde(0, 'Entravé jusqu\'à la fin de son prochain tour')]);
    A.pjTouche(p, m.id, false, 0, 'j1');
    expect(noms(p, 'j1')).toEqual(['Entravé']);
    expect(A.toucheNotee(p, m, false, 0, 'j1')).toEqual({ cran: 1, montant: 0 });
    A.pjTouche(p, m.id, false, 0, 'j1');
    expect(noms(p, 'j1')).toEqual([]);
    expect(A.toucheNotee(p, m, false, 0, 'j1').cran).toBe(0);
  });

  it("une attaque qui touche pose l'état, coup critique compris", () => {
    const { p, m } = avec([{ k: 'atk', nom: 'Étreinte', d1: 10, d2: 12, bonus: 5, degats: 8, critique: 13, type: 'contondant', note: 'Si elle touche : la cible est Agrippée.' }]);
    A.pjTouche(p, m.id, false, 0, 'j2');
    expect(noms(p, 'j2')).toEqual(['Agrippé']);
    A.pjTouche(p, m.id, false, 0, 'j2');
    expect(noms(p, 'j2')).toEqual(['Agrippé']);
    A.pjTouche(p, m.id, false, 0, 'j2');
    expect(noms(p, 'j2')).toEqual([]);
  });

  it("la table pose et retire un état à la main ; l'état survit au combat", () => {
    const { p, m } = avec([sauvegarde(5, 'À terre')]);
    A.pjTouche(p, m.id, false, 0, 'j0');
    A.ajouterEtat(p, 'j0', 'Charmé');
    A.ajouterEtat(p, 'inconnu', 'Charmé');
    expect(noms(p, 'j0')).toEqual(['À terre', 'Charmé']);
    A.degats(p, m.id, 999, '');
    expect(noms(p, 'j0')).toEqual(['À terre', 'Charmé']);
    A.retirerEtat(p, 'j0', p.etats!.j0[0].id);
    expect(noms(p, 'j0')).toEqual(['Charmé']);
  });

  it('reconnaît tous les états que les monstres du jeu infligent', () => {
    // Chaque monstre joue six tours : toute ligne qui écrit un mot à majuscule en « é » doit être reconnue ou sans état.
    let vus = 0;
    for (const type of Object.keys(DEFS)) {
      const p = A.nouvellePartie({ theme: type.split('.')[0], n: 4, niveau: 8, difficulte: 'std', longueur: 'moyen', graine: 'ETATS' });
      const s = p.salles[0];
      lancerCombat(p, s, [{ type, n: 1 }]);
      const m = s.combat!.monstres[0];
      for (let t = 0; t < 6; t++) {
        A.roundSuivant(p);
        A.tourMonstre(p, m.id);
        for (const l of m.dernier ?? []) {
          const texte = l.k === 'atk' ? l.note : l.k === 'save' ? l.echec : '';
          for (const mot of texte.match(/\b(?:Empoisonn|Entrav|Paralys|Neutralis|Charm|Effray|Aveugl|Agripp|Étourdi|Assourdi|Pétrifi)\S*|À terre|Inconscient\S*/g) ?? []) {
            expect(etatsDans(mot), `${type} : ${mot}`).toHaveLength(1);
            vus++;
          }
        }
      }
    }
    expect(vus).toBeGreaterThan(10);
  });
});

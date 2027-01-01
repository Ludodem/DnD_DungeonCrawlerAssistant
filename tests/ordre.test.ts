import { describe, expect, it } from 'vitest';
import { DEFS } from '../src/contenu';
import { lancerCombat } from '../src/moteur/combat';
import { actif, ordre, ordreConnu } from '../src/moteur/ordre';
import * as A from '../src/moteur/partie';
import type { Partie, Salle } from '../src/moteur/types';

const NOMS = [{ nom: 'Korgun Stoneward' }, { nom: 'Mira' }, { nom: 'Tob' }];
function scene(parts = [{ type: 'fort.lourd', n: 2 }]): { p: Partie; s: Salle } {
  const p = A.nouvellePartie({ theme: 'fort', n: 3, niveau: 5, difficulte: 'std', longueur: 'moyen', graine: 'ORDRE' }, NOMS);
  const s = p.salles[0];
  lancerCombat(p, s, parts);
  s.combat!.inits['fort.lourd'] = 12;
  return { p, s };
}
const cles = (p: Partie, s: Salle) => ordre(p, s).map((c) => c.label);

describe('ordre de jeu', () => {
  it("ne s'allume qu'une fois une initiative saisie", () => {
    const { p, s } = scene();
    expect(ordreConnu(s.combat)).toBe(false);
    A.fixerInitiatives(p, { j0: 15 });
    expect(ordreConnu(s.combat)).toBe(true);
  });

  it('range tout le monde du plus rapide au plus lent, les ennemis devant à égalité', () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 12, j1: 19, j2: 3 });
    expect(cles(p, s)).toEqual(['MI', 'A1', 'A2', 'KS', 'TO']);
    A.fixerInitiatives(p, { j0: 13 });
    expect(cles(p, s)).toEqual(['MI', 'KS', 'A1', 'A2', 'TO']);
    A.fixerInitiatives(p, { j0: 12 });
    expect(ordre(p, s).map((c) => c.init)).toEqual([19, 12, 12, 12, 3]);
  });

  it('un personnage sans initiative passe en dernier, un ennemi mort disparaît', () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 20 });
    expect(cles(p, s)).toEqual(['KS', 'A1', 'A2', 'MI', 'TO']);
    A.horsCombat(p, s.combat!.monstres[0].id);
    expect(cles(p, s)).toEqual(['KS', 'A2', 'MI', 'TO']);
  });

  it('un adversaire qui joue deux fois par round a deux places', () => {
    const boss = Object.keys(DEFS).find((t) => t.startsWith('fort.') && DEFS[t].tpr === 2)!;
    const { p, s } = scene([{ type: boss, n: 1 }]);
    s.combat!.inits[boss] = 18;
    A.fixerInitiatives(p, { j0: 10, j1: 10, j2: 10 });
    expect(ordre(p, s).map((c) => `${c.label}@${c.init}`)).toEqual(['A1@18', 'KS@10', 'MI@10', 'TO@10', 'A1@8']);
    const boss1 = s.combat!.monstres[0];
    A.tourMonstre(p, boss1.id);
    // Tant que la table n'a pas validé son tour, il garde la main et son médaillon reste allumé.
    expect(ordre(p, s).map((c) => c.joue)).toEqual([false, false, false, false, false]);
    expect(actif(p, s)!.cle).toBe(`${boss1.id}:0`);
    A.validerTour(p, boss1.id);
    expect(ordre(p, s).map((c) => c.joue)).toEqual([true, false, false, false, false]);
    expect(actif(p, s)!.label).toBe('KS');
  });
});

describe('passage de main', () => {
  it('le personnage actif est désigné tout seul, et la main passe quand il finit son tour', () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 });
    expect(actif(p, s)!.id).toBe('j1');
    expect(p.choisi).toBe('j1');
    A.tourPj(p, 'j1');
    expect(actif(p, s)!.id).toBe('j0');
    expect(p.choisi).toBe('j0');
    A.tourPj(p, 'j0');
    // Au tour d'un ennemi, on garde le dernier personnage désigné.
    const [a1, a2] = s.combat!.monstres;
    expect(actif(p, s)!.id).toBe(a1.id);
    expect(p.choisi).toBe('j0');
    A.tourMonstre(p, a1.id);
    // Jouer le suivant valide le tour du premier ; le dernier se valide d'un bouton.
    A.tourMonstre(p, a2.id);
    expect(ordre(p, s).find((c) => c.id === a1.id)!.joue).toBe(true);
    expect(actif(p, s)!.id).toBe(a2.id);
    A.validerTour(p, a2.id);
    expect(p.choisi).toBe('j2');
    A.tourPj(p, 'j2');
    expect(actif(p, s)).toBeNull();
    // Nouveau round : tout le monde rejoue, le plus rapide reprend la main.
    A.roundSuivant(p);
    expect(ordre(p, s).every((c) => !c.joue)).toBe(true);
    expect(p.choisi).toBe('j1');
  });

  it("une erreur se corrige : un second appui rend son tour à un personnage", () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 });
    A.tourPj(p, 'j1');
    A.tourPj(p, 'j1');
    expect(actif(p, s)!.id).toBe('j1');
  });

  it('la main passe si celui qui devait jouer meurt', () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 1, j1: 1, j2: 1 });
    const [a1, a2] = s.combat!.monstres;
    expect(actif(p, s)!.id).toBe(a1.id);
    A.degats(p, a1.id, 999, '');
    expect(actif(p, s)!.id).toBe(a2.id);
  });
});

describe("l'ordre n'est qu'une proposition", () => {
  it("la table donne la main à n'importe quel personnage, puis l'ordre reprend", () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 });
    // Tob (le plus lent) joue avant tout le monde.
    A.prendreLaMain(p, 'j2');
    expect(actif(p, s)!.id).toBe('j2');
    expect(p.choisi).toBe('j2');
    A.tourPj(p, 'j2');
    // Il est grisé alors que de plus rapides attendent encore : la main revient au premier de l'ordre.
    expect(ordre(p, s).map((c) => `${c.label}${c.joue ? '-' : ''}`)).toEqual(['MI', 'KS', 'A1', 'A2', 'TO-']);
    expect(actif(p, s)!.id).toBe('j1');
    expect(p.choisi).toBe('j1');
  });

  it("un ennemi peut jouer avant son rang, d'un simple choix de la table", () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 });
    const [a1, a2] = s.combat!.monstres;
    A.prendreLaMain(p, `${a2.id}:0`);
    expect(actif(p, s)!.id).toBe(a2.id);
    // Le dernier personnage désigné le reste pendant le tour d'un ennemi.
    expect(p.choisi).toBe('j1');
    A.tourMonstre(p, a2.id);
    expect(actif(p, s)!.id).toBe(a2.id);
    A.validerTour(p, a2.id);
    expect(actif(p, s)!.id).toBe('j1');
    expect(ordre(p, s).find((c) => c.id === a1.id)!.joue).toBe(false);
  });

  it("toucher un personnage qui a déjà joué le désigne sans lui rendre la main", () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 });
    A.tourPj(p, 'j1');
    A.prendreLaMain(p, 'j1');
    expect(p.choisi).toBe('j1');
    expect(actif(p, s)!.id).toBe('j0');
    // La table peut lui rendre son tour : il reprend aussitôt la main.
    A.tourPj(p, 'j1');
    expect(actif(p, s)!.id).toBe('j1');
  });

  it('sa réaction revient au personnage qui prend la main', () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 });
    A.reactionPj(p, 'j2');
    A.prendreLaMain(p, 'j2');
    expect(ordre(p, s).find((c) => c.id === 'j2')!.reaction).toBe(true);
  });
});

describe('réactions des personnages', () => {
  it('se dépense à la main et revient au début de son tour', () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 });
    const reaction = (id: string) => ordre(p, s).find((c) => c.id === id)!.reaction;
    A.reactionPj(p, 'j0');
    A.reactionPj(p, 'j2');
    expect([reaction('j0'), reaction('j1'), reaction('j2')]).toEqual([false, true, false]);
    A.tourPj(p, 'j1');
    // C'est à Korgun : sa réaction revient. Tob attend toujours son tour.
    expect([reaction('j0'), reaction('j2')]).toEqual([true, false]);
    A.reactionPj(p, 'j2');
    expect(reaction('j2')).toBe(true);
  });

  it("celle d'un ennemi se lit dans le même ordre", () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 20 });
    const a1 = s.combat!.monstres[0];
    A.opportunite(p, a1.id);
    expect(ordre(p, s).find((c) => c.id === a1.id)!.reaction).toBe(false);
  });
});

describe('20 naturel à l\'initiative', () => {
  it('fait jouer le personnage avant tout le monde, même avec un total plus bas', () => {
    const { p, s } = scene();
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 }, { j2: true });
    expect(cles(p, s)).toEqual(['TO', 'MI', 'KS', 'A1', 'A2']);
    expect(ordre(p, s)[0].crit).toBe(true);
    expect(ordre(p, s)[0].init).toBe(3);
    // Deux 20 naturels : le meilleur total d'abord.
    A.fixerInitiatives(p, {}, { j0: true });
    expect(cles(p, s).slice(0, 2)).toEqual(['KS', 'TO']);
    // Une erreur de saisie se corrige.
    A.fixerInitiatives(p, {}, { j2: false, j0: false });
    expect(cles(p, s)).toEqual(['MI', 'KS', 'A1', 'A2', 'TO']);
  });
});

describe('patrouille', () => {
  it('ouvre un nouveau combat : on ressaisit les initiatives', () => {
    const { p, s } = scene([{ type: 'fort.essaim', n: 1 }]);
    A.fixerInitiatives(p, { j0: 13, j1: 19, j2: 3 });
    A.tourPj(p, 'j1');
    A.degats(p, s.combat!.monstres[0].id, 999, '');
    A.fouiller(p, 1, 1);
    expect(ordreConnu(s.combat)).toBe(false);
    expect(s.combat!.jouesPj).toBeUndefined();
  });
});

/*
 * ATTENTION, DIVULGÂCHAGE. Monstres repris du SRD 5.2.1 : leurs valeurs sont celles du document,
 * leurs scripts de combat sont écrits pour l'outil. Chaque thème leur donne un autre nom et une autre allure.
 *
 * This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of
 * the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the
 * Creative Commons Attribution 4.0 International License, available at
 * https://creativecommons.org/licenses/by/4.0/legalcode.
 *
 * Adaptations : textes traduits et résumés ; distances en cases de 1,5 m ; les capacités à « Recharge »
 * suivent une cadence fixe d'un tour sur trois, parce que les monstres de l'outil sont réguliers ;
 * les usages « par jour » valent pour le combat.
 */
import { sort } from '../moteur/sorts';
import type { Carac, CtxTour, DefMonstre, Fixe, Monstre, PeauBloc } from '../moteur/types';

const PROCHE = 'le PJ le plus proche (égalité : celui qui a le moins de PV)';
const DERNIER = `le dernier PJ qui lui a infligé des dégâts (à défaut, ${PROCHE})`;
const TOILE = "Entravé jusqu'à ce que la toile soit détruite (CA 10, 5 PV, vulnérable au feu)";
const PARALYSIE = "Si l'attaque touche une créature qui n'est pas un mort-vivant : sauvegarde de Constitution DD 10, sinon Paralysé jusqu'à la fin de son prochain tour.";
const SUR_PARALYSE = 'Contre une cible Paralysée : avantage, et coup critique si elle touche à 1 case.';

const js = (f: number, d: number, c: number, i: number, s: number, ch: number): Record<Carac, number> => ({ for: f, dex: d, con: c, int: i, sag: s, cha: ch });

function bloc(p: PeauBloc, taille: string, fixe: Fixe, tour: (T: CtxTour, m: Monstre) => void, plus: Partial<DefMonstre> = {}): DefMonstre {
  return { nom: p.nom, pluriel: p.pluriel, allure: p.allure, signe: p.signe, mort: p.mort, taille, poids: 1, pvM: 1, caM: 0, degatsM: 1, init: fixe.init, js: {}, res: [], vul: [], imm: [], fixe, tour, ...plus };
}
/** Compte un usage limité ; faux quand il n'en reste plus. */
const user = (T: CtxTour, cle: string, max: number): boolean => {
  if ((T.mem[cle] ?? 0) >= max) return false;
  T.mem[cle] = (T.mem[cle] ?? 0) + 1;
  return true;
};

export const BLOCS: Record<string, (p: PeauBloc) => DefMonstre> = {
  /* Cultist Fanatic, CR 2. */
  fanatique: (p) =>
    bloc(p, 'Moyenne, 1 case', { pv: 44, ca: 13, cr: '2', xp: 450, init: 2, js: js(0, 2, 1, 0, 4, 1) }, (T) => {
      if (T.n === 0) {
        T.move('Reste derrière ses alliés, à 12 cases ou moins de sa cible.');
        T.jet(sort('Immobilisation de personne'), `le PJ humanoïde le plus proche en vue, à 12 cases ou moins`, 'Sagesse', 12, null, '', 'Paralysé ; nouvelle sauvegarde à la fin de chacun de ses tours', false);
        T.concentrer('Immobilisation de personne');
        return;
      }
      if (T.conc === 'Arme spirituelle') {
        T.frappe(sort('Arme spirituelle, action bonus'), 4, [['1d8+2', 'force']], "L'arme flotte de 4 cases vers le PJ le plus proche d'elle, puis frappe.");
      } else if (!T.conc && user(T, 'arme', 2)) {
        T.concentrer('Arme spirituelle');
        T.frappe(sort('Arme spirituelle, action bonus'), 4, [['1d8+2', 'force']], 'Une arme spectrale apparaît à côté du PJ le plus éloigné en vue, à 12 cases ou moins, et le frappe.');
      }
      if (T.n % 2 === 1 && user(T, 'injonction', 2)) {
        T.jet(sort('Injonction : « À genoux ! »'), `${PROCHE}, en vue à 12 cases ou moins`, 'Sagesse', 12, null, '', 'à son prochain tour, la cible se met À terre puis termine son tour', false);
      } else {
        T.move(`Avance de 6 cases vers un PJ Paralysé ; à défaut, vers ${PROCHE}.`);
        T.frappe('Lame du pacte', 4, [['1d8+2', 'tranchant'], ['2d6', 'nécrotique']], SUR_PARALYSE);
      }
    }),

  /* Mage, CR 6. */
  mage: (p) =>
    bloc(
      p,
      'Moyenne, 1 case',
      { pv: 81, ca: 15, cr: '6', xp: 2300, init: 2, js: js(-1, 2, 0, 6, 4, 0) },
      (T) => {
        T.info("Si un PJ est à 1 case de lui au début de son tour : action bonus, il lance le sort Foulée brumeuse (Misty Step), 3 fois au plus, et se téléporte de 6 cases, à l'écart.");
        const temps = T.n % 5;
        const decharges = () => {
          T.frappe('Décharge arcanique', 6, [['3d8+3', 'force']], `Portée 24 cases. Cible : ${DERNIER}.`);
          T.frappe('Décharge arcanique', 6, [['3d8+3', 'force']], 'Même cible.');
          T.frappe('Décharge arcanique', 6, [['3d8+3', 'force']], 'Cible : un PJ qui se concentre sur un sort ; à défaut, la même.');
        };
        if (temps === 0 && user(T, 'boule', 2)) {
          T.jet(sort('Boule de feu'), 'sphère de 4 cases de rayon, à 30 cases ou moins, de façon à toucher le plus de PJ sans toucher ses alliés', 'Dextérité', 14, '9d6', 'feu', '', true);
        } else if (temps === 2 && user(T, 'cone', 1)) {
          T.jet(sort('Cône de froid'), 'cône de 12 cases partant de lui, orienté pour toucher le plus de PJ', 'Constitution', 14, '8d8', 'froid', '', true);
        } else decharges();
        if (temps === 1 && (T.mem.cone ?? 0) < 1) T.sign("L'air se givre autour de ses doigts.");
        if (temps === 4 && (T.mem.boule ?? 0) < 2) T.sign('Une bille de feu grossit au bout de sa baguette.');
      },
      {
        bouclier: 3,
        traits: ["Réaction, 3 fois par combat : le sort Bouclier (Shield ; +5 à la CA jusqu'à son prochain tour), que l'outil déclenche quand vous saisissez sur sa fiche un jet d'attaque qui le touche. À la place, il peut lancer Contresort (Counterspell) sur le premier sort qu'un PJ lance à 12 cases ou moins : le lanceur fait une sauvegarde de Constitution DD 14, sinon son sort est perdu."],
      },
    ),

  /* Priest Acolyte, CR 1/4. */
  acolyte: (p) =>
    bloc(p, 'Moyenne, 1 case', { pv: 11, ca: 13, cr: '1/4', xp: 50, init: 0, js: js(2, 0, 1, 0, 2, 0) }, (T) => {
      if (T.allieBlesse && user(T, 'aide', 1)) T.soigner('Sort, en action bonus : Mot de guérison (Healing Word)', '2d4+2');
      else if (T.n === 0 && user(T, 'aide', 1)) {
        T.concentrer('Bénédiction');
        T.benir();
      }
      T.cond('Si un PJ est à 1 case de lui :');
      T.frappe('Masse', 4, [['1d6+2', 'contondant'], ['1d4', p.sombre ? 'nécrotique' : 'radiant']]);
      T.cond('Sinon :');
      T.move('Reste à 6 cases des PJ, derrière ses alliés.');
      T.frappe(p.sombre ? 'Flamme noire' : 'Flamme radieuse', 4, [['2d6', p.sombre ? 'nécrotique' : 'radiant']], `Portée 12 cases. Cible : ${PROCHE}.`);
    }),

  /* Priest, CR 2. */
  pretre: (p) =>
    bloc(p, 'Moyenne, 1 case', { pv: 38, ca: 13, cr: '2', xp: 450, init: 0, js: js(3, 0, 1, 1, 3, 1) }, (T) => {
      const type = p.sombre ? 'nécrotique' : 'radiant';
      if (T.allieBlesse && user(T, 'aide', 3)) T.soigner('Sort, en action bonus : Mot de guérison (Healing Word)', '2d4+3');
      else if (T.n === 0 && user(T, 'aide', 3)) {
        T.concentrer('Bénédiction');
        T.benir();
      }
      const gardiens = () => T.jet(sort('Esprits gardiens'), "tout PJ qui entre dans l'émanation de 3 cases autour de lui, ou qui y finit son tour ; sa vitesse y est divisée par deux", 'Sagesse', 13, '3d8', type, '', true);
      if (T.n === 1 && user(T, 'gardiens', 1)) {
        T.move('Avance de 6 cases pour avoir le plus de PJ possible à 3 cases de lui.');
        T.concentrer('Esprits gardiens');
        gardiens();
        return;
      }
      if (T.conc === 'Esprits gardiens') gardiens();
      T.move(`Avance de 6 cases vers ${PROCHE}.`);
      T.cond('Si un PJ est à 1 case de lui, deux attaques :');
      T.frappe('Masse', 5, [['1d6+3', 'contondant'], ['2d4', type]]);
      T.frappe('Masse', 5, [['1d6+3', 'contondant'], ['2d4', type]]);
      T.cond('Sinon, deux attaques :');
      T.frappe(p.sombre ? 'Flamme noire' : 'Flamme radieuse', 5, [['2d10', type]], `Portée 12 cases. Cible : ${PROCHE}.`);
      T.frappe(p.sombre ? 'Flamme noire' : 'Flamme radieuse', 5, [['2d10', type]], 'Même cible.');
    }),

  /* Ghoul, CR 1. */
  goule: (p) =>
    bloc(
      p,
      'Moyenne, 1 case',
      { pv: 22, ca: 12, cr: '1', xp: 200, init: 2, js: js(1, 2, 0, -2, 0, -2) },
      (T) => {
        T.move(`Court de 6 cases vers un PJ Paralysé ; à défaut, vers ${PROCHE}.`);
        if (T.n % 2 === 0) T.frappe('Griffes', 4, [['1d4+2', 'tranchant']], `${PARALYSIE} Les elfes y sont insensibles.`);
        else {
          T.frappe('Morsure', 4, [['1d6+2', 'perforant'], ['1d6', 'nécrotique']], SUR_PARALYSE);
          T.frappe('Morsure', 4, [['1d6+2', 'perforant'], ['1d6', 'nécrotique']], 'Même cible.');
        }
      },
      { imm: ['poison'] },
    ),

  /* Ghast, CR 2. */
  bleme: (p) =>
    bloc(
      p,
      'Moyenne, 1 case',
      { pv: 36, ca: 13, cr: '2', xp: 450, init: 3, js: js(3, 3, 0, 0, 2, -1) },
      (T) => {
        T.move(`Court de 6 cases vers un PJ Paralysé ; à défaut, vers ${PROCHE}.`);
        if (T.n % 2 === 0) T.frappe('Griffes', 5, [['2d6+3', 'tranchant']], PARALYSIE);
        else T.frappe('Morsure', 5, [['1d8+3', 'perforant'], ['2d8', 'nécrotique']], SUR_PARALYSE);
      },
      {
        res: ['nécrotique'],
        imm: ['poison'],
        traits: ["Puanteur : tout PJ qui commence son tour à 1 case de lui fait une sauvegarde de Constitution DD 10, sinon il est Empoisonné jusqu'au début de son prochain tour. S'il réussit, cette puanteur ne lui fait plus rien de la journée."],
      },
    ),

  /* Giant Spider, CR 1. */
  araignee: (p) =>
    bloc(p, 'Grande, 2 × 2 cases', { pv: 26, ca: 14, cr: '1', xp: 200, init: 3, js: js(2, 3, 1, -4, 0, -3) }, (T) => {
      if (T.n % 3 === 0) {
        T.jet('Toile', 'le PJ le plus éloigné en vue, à 12 cases ou moins', 'Dextérité', 13, null, '', TOILE, false);
        T.move('Puis avance de 6 cases vers lui, par les murs ou le plafond au besoin.');
        return;
      }
      T.move(`Avance de 6 cases, par les murs ou le plafond au besoin, vers un PJ Entravé ; à défaut, vers ${PROCHE}.`);
      T.frappe('Morsure', 5, [['1d8+3', 'perforant'], ['2d6', 'poison']], 'Avantage contre une cible Entravée.');
      if (T.n % 3 === 2) T.sign(p.signes?.[0] ?? 'Son abdomen se contracte.');
    }),

  /* Ettercap, CR 2. */
  ettercap: (p) =>
    bloc(p, 'Moyenne, 1 case', { pv: 44, ca: 13, cr: '2', xp: 450, init: 2, js: js(2, 2, 1, -2, 1, -1) }, (T) => {
      if (T.n % 3 === 0) {
        T.jet('Fil de toile', 'le PJ le plus éloigné en vue, à 6 cases ou moins', 'Dextérité', 12, null, '', TOILE, false);
        return;
      }
      T.info('Action bonus : si un PJ Entravé par sa toile est à 6 cases ou moins, il le tire de 5 cases droit vers lui.');
      T.move(`Avance de 6 cases, par les murs ou le plafond au besoin, vers un PJ Entravé ; à défaut, vers ${PROCHE}.`);
      T.frappe('Morsure', 4, [['1d6+2', 'perforant'], ['1d4', 'poison']], "Si l'attaque touche : la cible est Empoisonnée jusqu'au début de son prochain tour.");
      T.frappe('Griffes', 4, [['2d4+2', 'tranchant']], 'Même cible.');
      if (T.n % 3 === 2) T.sign(p.signes?.[0] ?? 'Il enroule un fil autour de son poignet.');
    }),

  /* Harpy, CR 1. */
  harpie: (p) =>
    bloc(p, 'Moyenne, 1 case, vole', { pv: 38, ca: 11, cr: '1', xp: 200, init: 1, js: js(1, 1, 1, -2, 0, 1) }, (T) => {
      if (T.conc !== 'Chant envoûtant' && user(T, 'chant', 2)) {
        T.move('Se perche à 8 cases au moins des PJ, hors de leur portée si possible.');
        T.jet('Chant envoûtant', "tous les PJ humanoïdes qui l'entendent", 'Sagesse', 11, null, '', "Charmé tant que dure le chant : la cible est Neutralisée et, à son tour, avance droit vers ce monstre sans éviter les attaques d'opportunité. Elle refait la sauvegarde à la fin de chacun de ses tours, avant d'entrer dans une zone dangereuse, et chaque fois qu'un autre que ce monstre la blesse", false);
        T.info("Qui réussit la sauvegarde n'est plus affecté par ce chant de la journée.");
        T.concentrer('Chant envoûtant');
        return;
      }
      T.move("Vole de 8 cases vers un PJ Charmé arrivé près de lui ; à défaut, vers le PJ le plus isolé.");
      T.frappe('Serres', 3, [['2d4+1', 'tranchant']]);
    }),

  /* Hobgoblin Captain, CR 3. */
  capitaine: (p) =>
    bloc(
      p,
      'Moyenne, 1 case',
      { pv: 58, ca: 17, cr: '3', xp: 700, init: 4, js: js(2, 2, 2, 1, 0, 1) },
      (T) => {
        T.move(`Se place pour garder le plus d'alliés possible à 2 cases de lui, puis avance vers ${PROCHE} (6 cases en tout).`);
        T.cond('Si un PJ est à 1 case de lui, deux attaques :');
        T.frappe('Espadon', 4, [['2d6+2', 'tranchant'], ['1d6', 'poison']], 'Avec avantage (son aura).');
        T.frappe('Espadon', 4, [['2d6+2', 'tranchant'], ['1d6', 'poison']], 'Avec avantage (son aura).');
        T.cond('Sinon, deux attaques :');
        T.frappe('Arc long', 4, [['1d8+2', 'perforant'], ['2d4', 'poison']], 'Portée 30 cases, avec avantage (son aura). Cible : le PJ le plus éloigné en vue.');
        T.frappe('Arc long', 4, [['1d8+2', 'perforant'], ['2d4', 'poison']], 'Même cible.');
      },
      { traits: ["Aura d'autorité : tant qu'il n'est pas Neutralisé, lui et ses alliés à 2 cases ou moins de lui ont l'avantage aux jets d'attaque et de sauvegarde. Pour eux, lisez la valeur « avec avantage »."] },
    ),

  /* Mummy, CR 3. */
  momie: (p) =>
    bloc(
      p,
      'Moyenne, 1 case',
      { pv: 58, ca: 11, cr: '3', xp: 700, init: -1, js: js(3, -1, 2, -2, 3, 1) },
      (T) => {
        T.jet("Regard d'épouvante", "un PJ en vue à 12 cases ou moins : le plus proche qui n'y a pas encore résisté", 'Sagesse', 11, null, '', "Effrayé jusqu'à la fin du prochain tour de ce monstre", false);
        T.info("Qui réussit la sauvegarde n'est plus affecté par ce regard de la journée.");
        T.move(`Marche de 4 cases vers ${PROCHE}.`);
        const malediction = "Si l'attaque touche : la cible est maudite et ne peut plus récupérer de PV tant que la malédiction n'est pas levée.";
        T.frappe('Poing putride', 5, [['1d10+3', 'contondant'], ['3d6', 'nécrotique']], malediction);
        T.frappe('Poing putride', 5, [['1d10+3', 'contondant'], ['3d6', 'nécrotique']], 'Même cible, même malédiction.');
      },
      { vul: ['feu'], imm: ['nécrotique', 'poison'] },
    ),
};

/** Habille les blocs du SRD choisis par un thème. */
export function habillerBlocs(peaux: Record<string, PeauBloc>): Record<string, DefMonstre> {
  return Object.fromEntries(Object.entries(peaux).map(([id, peau]) => [id, BLOCS[id](peau)]));
}

export const ATTRIBUTION =
  'Cet outil reprend des éléments du System Reference Document 5.2.1 (« SRD 5.2.1 ») de Wizards of the Coast LLC, disponible sur https://www.dndbeyond.com/srd. Le SRD 5.2.1 est distribué sous licence Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/legalcode.';

/*
 * ATTENTION, DIVULGÂCHAGE. Les traditions des lanceurs de sorts inventés : pour chaque niveau
 * d'emplacement, un sort de contrôle et un sort de dégâts, plus un sort mineur.
 *
 * Tous les sorts sont ceux du SRD 5.2.1 (voir l'attribution dans srd.ts), avec leurs effets, portées
 * et dégâts d'origine, traduits et résumés. Le DD et le bonus d'attaque sont ceux du monstre.
 * Un lanceur de niveau N dispose d'emplacements jusqu'au niveau N/2 arrondi au supérieur.
 */
import { sort } from '../moteur/sorts';
import type { CtxTour } from '../moteur/types';

const PROCHE = 'le PJ le plus proche (égalité : celui qui a le moins de PV)';
const DERNIER = `le dernier PJ qui lui a infligé des dégâts (à défaut, ${PROCHE})`;
const AU_MIEUX = 'de façon à toucher le plus de PJ sans toucher ses alliés';

type Lancer = (T: CtxTour) => void;
export interface Tradition {
  mineur: Lancer;
  /** Par niveau d'emplacement, de 1 à 4. */
  controle: Record<number, Lancer>;
  degats: Record<number, Lancer>;
}
/** Les sorts mineurs gagnent un dé au niveau 5. */
const mineur = (T: CtxTour, de: number) => `${T.L >= 5 ? 2 : 1}d${de}`;

export const TRADITIONS: Record<string, Tradition> = {
  evocation: {
    mineur: (T) => T.frappe(sort('Trait de feu'), T.B.atk, [[mineur(T, 10), 'feu']], `Attaque de sort à distance, portée 24 cases. Cible : ${DERNIER}.`),
    controle: {
      1: (T) => T.jet(sort('Graisse'), 'carré de 2 cases de côté, à 12 cases ou moins, sous le plus de PJ possible', 'Dextérité', T.B.dd, null, '', 'À terre. La zone reste un terrain difficile pendant 1 minute ; qui y entre ou y finit son tour refait la sauvegarde', false),
      2: (T) => {
        T.jet(sort("Toile d'araignée"), `cube de 4 cases de côté, à 12 cases ou moins, ${AU_MIEUX}`, 'Dextérité', T.B.dd, null, '', "Entravé tant qu'il reste dans la toile ; il s'en libère par une action et un test de Force (Athlétisme) contre ce DD. Même sauvegarde pour qui entre dans la toile ou y commence son tour. C'est un terrain difficile, et le feu la détruit", false);
        T.concentrer("Toile d'araignée");
      },
      3: (T) => {
        T.jet(sort('Lenteur'), "jusqu'à six PJ dans un cube de 8 cases de côté, à 24 cases ou moins", 'Sagesse', T.B.dd, null, '', 'vitesse divisée par deux, −2 à la CA et aux sauvegardes de Dextérité, plus de réaction, une action ou une action bonus par tour mais pas les deux, et une seule attaque par action. Nouvelle sauvegarde à la fin de chacun de ses tours', false);
        T.concentrer('Lenteur');
      },
      4: (T) => {
        T.jet(sort('Tentacules noirs'), `carré de 4 cases de côté, à 18 cases ou moins, ${AU_MIEUX}`, 'Force', T.B.dd, '3d6', 'contondant', "Entravé jusqu'à la fin du sort ; il s'en libère par une action et un test de Force (Athlétisme) contre ce DD", false);
        T.info('La zone est un terrain difficile. Qui y entre ou y finit son tour refait la sauvegarde, une fois par tour.');
        T.concentrer('Tentacules noirs');
      },
    },
    degats: {
      1: (T) => {
        T.move("S'avance pour avoir le plus de PJ possible dans son cône.");
        T.jet(sort('Mains brûlantes'), 'cône de 3 cases partant de lui', 'Dextérité', T.B.dd, '3d6', 'feu', '', true);
      },
      2: (T) => T.jet(sort('Fracassement'), `sphère de 2 cases de rayon, à 12 cases ou moins, ${AU_MIEUX}`, 'Constitution', T.B.dd, '3d8', 'tonnerre', '', true),
      3: (T) => T.jet(sort('Boule de feu'), `sphère de 4 cases de rayon, à 30 cases ou moins, ${AU_MIEUX}`, 'Dextérité', T.B.dd, '8d6', 'feu', '', true),
      4: (T) => {
        T.jet(sort('Tempête de grêle'), `cylindre de 4 cases de rayon, à 60 cases ou moins, ${AU_MIEUX}`, 'Dextérité', T.B.dd, '2d10+4d6', 'contondants et de froid', '', true);
        T.info("Le sol de la zone devient un terrain difficile jusqu'à la fin de son prochain tour.");
      },
    },
  },

  enchantement: {
    mineur: (T) => T.jet(sort('Moquerie cruelle'), `${DERNIER}, à 12 cases ou moins`, 'Sagesse', T.B.dd, mineur(T, 6), 'psychique', "désavantage à son prochain jet d'attaque avant la fin de son prochain tour", false, 1),
    controle: {
      1: (T) => {
        T.jet(sort('Sommeil'), 'les PJ dans une sphère de 1 case de rayon, à 12 cases ou moins', 'Sagesse', T.B.dd, null, '', "Neutralisé jusqu'à la fin de son prochain tour, puis nouvelle sauvegarde : s'il la rate aussi, Inconscient tant que dure le sort. Des dégâts, ou un allié à 1 case qui y consacre son action, le réveillent. Les elfes réussissent d'office", false);
        T.concentrer('Sommeil');
      },
      2: (T) => {
        T.jet(sort('Immobilisation de personne'), 'le PJ humanoïde le plus proche en vue, à 12 cases ou moins', 'Sagesse', T.B.dd, null, '', 'Paralysé ; nouvelle sauvegarde à la fin de chacun de ses tours', false, 1);
        T.concentrer('Immobilisation de personne');
      },
      3: (T) => {
        T.jet(sort('Motif hypnotique'), `les PJ qui voient le motif dans un cube de 6 cases de côté, à 24 cases ou moins, ${AU_MIEUX}`, 'Sagesse', T.B.dd, null, '', "Charmé tant que dure le sort : Neutralisé, vitesse 0. Des dégâts, ou un allié qui y consacre son action, l'en sortent", false);
        T.concentrer('Motif hypnotique');
      },
      4: (T) => {
        T.jet(sort('Confusion'), `les PJ dans une sphère de 2 cases de rayon, à 18 cases ou moins, ${AU_MIEUX}`, 'Sagesse', T.B.dd, null, '', "ni action bonus ni réaction, et 1d10 au début de chacun de ses tours : 1, il se déplace au hasard sans agir ; 2 à 6, il ne fait rien ; 7 ou 8, il attaque au corps à corps une créature au hasard à sa portée ; 9 ou 10, il agit comme il veut. Nouvelle sauvegarde à la fin de chacun de ses tours", false);
        T.concentrer('Confusion');
      },
    },
    // Un seul sort de dégâts, lancé avec un emplacement de plus en plus haut : un dé de plus par niveau.
    degats: Object.fromEntries(
      [1, 2, 3, 4].map((rang) => [
        rang,
        (T: CtxTour) => T.jet(sort('Murmures dissonants'), 'le PJ le plus proche de lui en vue, à 12 cases ou moins', 'Sagesse', T.B.dd, `${2 + rang}d6`, 'psychique', "la cible utilise aussitôt sa réaction, si elle l'a encore, pour s'éloigner de lui le plus loin possible", true, 1),
      ]),
    ),
  },

  necromancie: {
    mineur: (T) => {
      T.move(`S'avance de 6 cases vers ${PROCHE}.`);
      T.frappe(sort('Contact glacial'), T.B.atk, [[mineur(T, 10), 'nécrotique']], "Attaque de sort au corps à corps. Si elle touche : la cible ne peut pas récupérer de PV jusqu'à la fin du prochain tour du lanceur.");
    },
    controle: {
      1: (T) => {
        T.jet(sort('Fléau'), "jusqu'à trois PJ en vue, à 6 cases ou moins : les plus proches", 'Charisme', T.B.dd, null, '', "−1d4 à ses jets d'attaque et de sauvegarde tant que dure le sort", false);
        T.concentrer('Fléau');
      },
      2: (T) => T.jet(sort('Cécité/Surdité'), 'le PJ le plus éloigné en vue, à 24 cases ou moins', 'Constitution', T.B.dd, null, '', 'Aveuglé pendant 1 minute ; nouvelle sauvegarde à la fin de chacun de ses tours', false, 1),
      3: (T) => terreur(T),
      4: (T) => terreur(T),
    },
    degats: {
      ...Object.fromEntries(
        [1, 2, 3].map((rang) => [
          rang,
          (T: CtxTour) => T.frappe(sort('Rayon empoisonné'), T.B.atk, [[`${1 + rang}d8`, 'poison']], `Attaque de sort à distance, portée 12 cases. Cible : ${DERNIER}. Si elle touche : la cible est Empoisonnée jusqu'à la fin du prochain tour du lanceur.`),
        ]),
      ),
      4: (T) => T.jet(sort('Flétrissement'), 'le PJ le plus blessé en vue, à 6 cases ou moins', 'Constitution', T.B.dd, '8d8', 'nécrotique', '', true, 1),
    },
  },
};

function terreur(T: CtxTour): void {
  T.move("S'avance pour avoir le plus de PJ possible dans son cône.");
  T.jet(sort('Terreur'), 'cône de 6 cases partant de lui', 'Sagesse', T.B.dd, null, '', "lâche ce qu'il tient et devient Effrayé tant que dure le sort. À chacun de ses tours, il Fonce pour s'éloigner du lanceur ; s'il finit son tour hors de sa vue, nouvelle sauvegarde", false);
  T.concentrer('Terreur');
}

/** Le plus haut niveau d'emplacement d'un lanceur de ce niveau (plafonné à 4 dans l'outil). */
export const rangDeSort = (niveau: number): number => Math.min(4, Math.ceil(niveau / 2));

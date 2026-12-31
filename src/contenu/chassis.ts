/*
 * ATTENTION, DIVULGÂCHAGE. Les châssis : la mécanique de chaque monstre (chiffres et script),
 * sans son apparence. Chaque thème les habille d'une « peau » différente.
 */
import { PALIER } from '../moteur/echelle';
import type { CtxTour, DefMonstre, Peau } from '../moteur/types';
import { rangDeSort, TRADITIONS } from './traditions';

const PROCHE = 'le PJ le plus proche (égalité : celui qui a le moins de PV)';
const DERNIER = `le dernier PJ qui lui a infligé des dégâts (à défaut, ${PROCHE})`;

/*
 * À partir du niveau 5, les combattants de mêlée et les tireurs attaquent deux fois par tour, comme la plupart
 * des créatures officielles de ce rang (dans le SRD, du CR 2 au CR 5, toutes celles qui tirent tirent plusieurs fois) : deux coups à 0,8 valent plus qu'un seul, et le second peut changer de cible si le
 * premier a mis la sienne à terre. Leur valeur en XP monte d'autant, donc ils sont moins nombreux par combat.
 */
const DEUX_COUPS = 0.8;
const DEUX_TIRS = 0.7;
const SECONDE = 'Même cible. Si elle est tombée ou hors de portée : le PJ le plus proche à portée.';
const frappeDeux = (T: CtxTour): boolean => T.L >= PALIER.niveau;

const commun = (p: Peau) => ({ nom: p.nom, pluriel: p.pluriel, allure: p.allure, signe: p.signe, mort: p.mort, res: p.res ?? [], vul: p.vul ?? [], imm: p.imm ?? [] });
const signe = (p: Peau, i: number): string => p.signes?.[i] ?? '';

export const CHASSIS: Record<string, (p: Peau) => DefMonstre> = {
  /* Petit, nombreux, fonce et frappe. */
  essaim: (p) => ({
    ...commun(p), taille: p.taille ?? 'Petite, 1 case', poids: 0.5, pvM: 0.35, caM: 0, degatsM: 0.7, init: 2, js: { dex: 'mid' },
    tour(T) {
      T.move(`Fonce jusqu'à 6 cases vers ${PROCHE}.${p.dep ? ` ${p.dep}` : ''}`);
      T.atk(p.a[0], 1, p.types[0], `+${Math.ceil(T.L / 2)} dégâts si un allié du même type est adjacent à la même cible.`);
    },
  }),
  /* Lent et solide : deux tours de coups, puis un cône annoncé. */
  lourd: (p) => ({
    ...commun(p), taille: p.taille ?? 'Moyenne, 1 case', poids: 1, pvM: 1.1, caM: 0, degatsM: 1, init: -1, js: { con: 'hi', for: 'mid' },
    tour(T) {
      const phase = T.n % 3;
      if (phase < 2) {
        T.move(`Marche de 4 cases vers ${DERNIER}.`);
        if (frappeDeux(T)) {
          T.atk(p.a[0], DEUX_COUPS, p.types[0]);
          T.atk(`${p.a[0]}, seconde attaque`, DEUX_COUPS, p.types[0], SECONDE);
        } else T.atk(p.a[0], 1, p.types[0]);
        if (phase === 1) T.sign(signe(p, 0));
      } else {
        T.move(`Se tourne vers ${DERNIER} et avance de 4 cases au besoin.`);
        T.save(p.a[1], 'cône de 3 cases vers sa cible', p.jets?.[0] ?? 'Constitution', 0, 1.2, p.types[1], "vitesse réduite de 2 cases jusqu'à la fin de son prochain tour", true);
      }
    },
  }),
  /* Tire de loin, garde ses distances, puis une zone annoncée. */
  tireur: (p) => ({
    ...commun(p), taille: p.taille ?? 'Moyenne, 1 case', poids: 1, pvM: 0.7, caM: -1, degatsM: 1, init: 1, distance: true, js: { dex: 'mid', sag: 'mid' },
    tour(T) {
      const phase = T.n % 3;
      const cible = 'le PJ le plus éloigné en vue, à 12 cases ou moins';
      T.move("Si un PJ est à 2 cases ou moins : s'en éloigne d'abord de 6 cases (provoque des attaques d'opportunité).");
      if (phase < 2) {
        if (frappeDeux(T)) {
          // Deux tirs, un peu plus légers que les coups de mêlée : il est fragile mais hors d'atteinte.
          T.atk(p.a[0], DEUX_TIRS, p.types[0], `Attaque à distance, portée 12 cases. Cible : ${cible}.`);
          T.atk(`${p.a[0]}, second tir`, DEUX_TIRS, p.types[0], 'Attaque à distance, portée 12 cases. Même cible. Si elle est tombée : le PJ en vue le plus éloigné ensuite.');
        } else T.atk(p.a[0], 1, p.types[0], `Attaque à distance, portée 12 cases. Cible : ${cible}.`);
        if (phase === 1) T.sign(signe(p, 0));
      } else {
        T.save(p.a[1], `sa cible (${cible}) et toute créature à 1 case d'elle`, p.jets?.[0] ?? 'Dextérité', 0, 1.1, p.types[1], '', true);
      }
    },
  }),
  /* Rapide, vise le plus faible, renverse, se replie une fois. */
  meute: (p) => ({
    ...commun(p), taille: p.taille ?? 'Moyenne, 1 case', poids: 1, pvM: 0.85, caM: 0, degatsM: 1, init: 3, js: { dex: 'hi', for: 'mid' },
    tour(T, m) {
      if (T.sang && !m.f) {
        m.f = 1;
        T.info('Blessé : rompt le combat.');
        T.move("Se désengage et s'éloigne de 8 cases du PJ le plus proche. N'attaque pas ce tour.");
        return;
      }
      T.move("Court jusqu'à 8 cases vers le PJ qui a le moins de PV à 8 cases ou moins (à défaut, le plus proche).");
      const avantage = 'Avantage si un allié du même type est adjacent à la cible.';
      const coup = frappeDeux(T) ? DEUX_COUPS : 1;
      if (T.n % 2 === 0) T.atk(p.a[0], coup, p.types[0], avantage);
      else T.atk(p.a[1], coup, p.types[1], `${avantage} Si l'attaque touche : sauvegarde de Force DD ${T.B.dd}, sinon la cible est À terre.`);
      if (frappeDeux(T)) T.atk(`${p.a[0]}, seconde attaque`, DEUX_COUPS, p.types[0], `${SECONDE} ${avantage}`);
    },
  }),
  /* Gros, cuirassé, charge ; frénétique une fois blessé. */
  brute: (p) => ({
    ...commun(p), taille: p.taille ?? 'Grande, 2 × 2 cases', poids: 2, pvM: 1.7, caM: 2, degatsM: 1, init: 0, caSang: 2, js: { for: 'hi', con: 'hi', dex: 'lo' },
    tour(T, m) {
      if (T.sang && !m.f) {
        m.f = 1;
        T.info(signe(p, 0));
      }
      T.cond(`Si sa cible (${PROCHE}) est à 4 cases ou plus, en ligne droite et sans obstacle :`);
      T.move("Charge jusqu'à 8 cases en ligne droite.");
      T.atk(p.a[0], 1.4, p.types[0], `Si l'attaque touche : sauvegarde de Force DD ${T.B.dd}, sinon la cible est repoussée d'1 case et À terre.`);
      T.cond('Sinon :');
      T.move('Avance de 5 cases vers sa cible.');
      T.atk(p.a[1], 1.1, p.types[1]);
      if (T.sang) T.atk(`${p.a[1]}, seconde attaque`, 1.1, p.types[1]);
    },
  }),
  /* Insaisissable : harcèle le PJ isolé et l'attire à lui. */
  leurre: (p) => ({
    ...commun(p), taille: p.taille ?? 'Petite, 1 case, vole', poids: 1, pvM: 0.55, caM: 2, degatsM: 1, init: 4, js: { dex: 'hi', sag: 'mid' },
    tour(T) {
      const cible = "le PJ le plus isolé (le moins d'alliés à 2 cases ou moins ; égalité : le plus proche)";
      const repli = "Puis s'éloigne de 4 cases sans provoquer d'attaque d'opportunité.";
      if (T.n % 2 === 0) {
        T.move(`Vole jusqu'à 8 cases vers ${cible}, à travers les créatures au besoin.`);
        T.atk(p.a[0], 1, p.types[0]);
        T.move(repli);
        T.sign(signe(p, 0));
      } else {
        T.save(p.a[1], `sa cible (${cible}), si elle est en vue à 12 cases ou moins`, 'Sagesse', 0, 0.9, p.types[1], "la cible utilise sa réaction pour avancer de 4 cases droit vers lui, en provoquant des attaques d'opportunité", true, 1);
        T.move(repli);
      }
    },
  }),
  /* Le maître des lieux : énorme, deux tours par round, quatre temps. */
  boss: (p) => ({
    ...commun(p), taille: p.taille ?? 'Très grande, 3 × 3 cases', poids: 4, pvM: 1, solo: 1.15, caM: 2, degatsM: 1, init: 1, tpr: 2, caSang: 2, js: { for: 'hi', con: 'hi', sag: 'hi', dex: 'lo' },
    tour(T, m) {
      if (T.sang && !m.f) {
        m.f = 1;
        T.info(`${signe(p, 0)} Sa vitesse passe à 6 cases et sa CA baisse.`);
      }
      const vitesse = T.sang ? 6 : 3;
      const temps = T.n % 4;
      if (temps === 0) {
        T.move(`Se déplace de ${vitesse} cases vers ${PROCHE}.`);
        T.atk(p.a[0], 1.2, p.types[0], 'Allonge 2 cases. Cible : le PJ le plus proche.');
        T.atk(p.a[0], 1.2, p.types[0], 'Allonge 2 cases. Cible : le dernier PJ qui lui a infligé des dégâts (à défaut, le même).');
      } else if (temps === 1) {
        if (p.ponte) T.info(p.ponte);
        T.spawn('essaim', T.np >= 6 ? 3 : 2);
        T.sign(signe(p, 1));
      } else if (temps === 2) {
        T.save(p.a[1], `toutes les créatures à ${T.sang ? 5 : 4} cases ou moins, sauf ses alliés`, p.jets?.[0] ?? 'Constitution', 1, 1.5, p.types[1], 'la cible est repoussée de 2 cases', true);
      } else {
        T.move(`Se déplace de ${vitesse} cases vers le PJ le plus éloigné à sa portée.`);
        T.atk(p.a[2], 1.1, p.types[2], `Allonge 3 cases. Si l'attaque touche : la cible est Agrippée (évasion DD ${T.B.dd}) et tirée de 2 cases vers lui.`);
      }
    },
  }),
  /*
   * Le lanceur de sorts : fragile, à distance, il alterne contrôle, dégâts et sort mineur.
   * Ses sorts sont des sorts officiels, choisis selon le niveau du groupe (traditions.ts).
   */
  lanceur: (p) => ({
    ...commun(p), taille: p.taille ?? 'Moyenne, 1 case', poids: 2, pvM: 0.75, caM: 0, degatsM: 1, init: 2, distance: true, js: { int: 'hi', sag: 'hi', con: 'mid' },
    tour(T) {
      const tradition = TRADITIONS[p.tradition ?? 'evocation'];
      const rang = rangDeSort(T.L);
      const reste = (cle: string, max: number) => (T.mem[cle] ?? 0) < max;
      const depenser = (cle: string) => void (T.mem[cle] = (T.mem[cle] ?? 0) + 1);
      T.move("Se tient à 6 cases ou plus des PJ, derrière ses alliés. Si un PJ est à 1 case de lui, il s'en éloigne d'abord de 6 cases (provoque des attaques d'opportunité).");
      const temps = T.n % 4;
      // Deux sorts de contrôle et trois sorts de dégâts par combat ; ensuite, le sort mineur.
      if (temps === 0 && !T.conc && reste('controle', 2)) {
        depenser('controle');
        tradition.controle[rang](T);
      } else if (temps !== 2 && reste('degats', 3)) {
        depenser('degats');
        tradition.degats[rang](T);
      } else tradition.mineur(T);
      // Le tour suivant sera un sort de dégâts : on le voit venir.
      if ((temps === 0 || temps === 2) && reste('degats', 3)) T.sign(signe(p, 0));
    },
  }),
  /* Celui qui fait payer le passage, si on le force à se battre. */
  gardien: (p) => ({
    ...commun(p), taille: p.taille ?? 'Moyenne, 1 case', poids: 4, pvM: 1, solo: 0.6, caM: 1, degatsM: 1, init: 2, tpr: 2, js: { sag: 'hi', cha: 'hi', con: 'mid' },
    tour(T) {
      if (T.n % 2 === 0) {
        T.move(`Avance jusqu'à 6 cases vers ${PROCHE}.`);
        T.atk(p.a[0], 1.3, p.types[0], "Si l'attaque touche : la cible est repoussée de 2 cases.");
      } else {
        T.save(p.a[1], 'le PJ qui porte le plus de richesses sur lui, à 12 cases ou moins', 'Sagesse', 0, 1.2, p.types[1], "la cible ne peut pas s'éloigner de lui jusqu'à la fin de son prochain tour", true, 1);
      }
    },
  }),
};

/** Habille un monstre à part, sous son propre nom, avec la mécanique d'un châssis : il n'entre dans aucune composition ordinaire. */
export const habillerEn = (chassis: string, peau: Peau): DefMonstre => CHASSIS[chassis](peau);

/** Habille tous les châssis avec les peaux d'un thème. */
export function habiller(peaux: Record<string, Peau>): Record<string, DefMonstre> {
  return Object.fromEntries(Object.entries(peaux).map(([id, peau]) => [id, CHASSIS[id](peau)]));
}

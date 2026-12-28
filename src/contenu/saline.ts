/*
 * ATTENTION, DIVULGÂCHAGE. Ce fichier contient tout le donjon « La Saline noyée » :
 * monstres, scripts, pièges, rencontres, trésors. Qui compte y jouer ne le lit pas.
 */
import type { DefMonstre, DefPiege, Genre, Objet, TypeDecor } from '../moteur/types';

export const TITRE = 'La Saline noyée';

const PROCHE = 'le PJ le plus proche (égalité : celui qui a le moins de PV)';

export const DEFS: Record<string, DefMonstre> = {
  rampe: {
    nom: 'Rampe-sel', pluriel: 'Rampe-sel', taille: 'Petite, 1 case', poids: 0.5, pvM: 0.35, caM: 0, degatsM: 0.7, init: 2,
    js: { dex: 'mid' }, res: [], vul: ['contondant'], imm: [],
    allure: "Des crabes gros comme un chien, à la carapace de sel gris, qui courent aussi bien au plafond qu'au sol.",
    signe: '', mort: 'Il éclate en une gerbe de cristaux.',
    tour(T) {
      T.move(`Fonce jusqu'à 6 cases vers ${PROCHE}. Il passe par les murs et le plafond.`);
      T.atk('Pinces', 1, 'tranchant', `+${Math.ceil(T.L / 2)} dégâts si un autre rampe-sel est adjacent à la même cible.`);
    },
  },
  saunier: {
    nom: 'Saunier creux', pluriel: 'Sauniers creux', taille: 'Moyenne, 1 case', poids: 1, pvM: 1.1, caM: 0, degatsM: 1, init: -1,
    js: { con: 'hi', for: 'mid' }, res: ['nécrotique'], vul: [], imm: ['poison'],
    allure: 'Un mineur desséché, la peau craquelée de sel, les orbites pleines de cristaux. Il avance lentement, sans un bruit.',
    signe: 'Un de ses bras se détache et tombe en poussière.', mort: "Il s'affaisse en un tas de sel et de chiffons.",
    tour(T) {
      const p = T.n % 3;
      const cible = `le dernier PJ qui l'a blessé (à défaut, ${PROCHE})`;
      if (p < 2) {
        T.move(`Marche de 4 cases vers ${cible}.`);
        T.atk('Poing de sel', 1, 'contondant');
        if (p === 1) T.sign('Sa mâchoire se décroche. Un sifflement sec monte de sa gorge.');
      } else {
        T.move(`Se tourne vers ${cible} et avance de 4 cases au besoin.`);
        T.save('Souffle desséchant', 'cône de 3 cases vers sa cible', 'Constitution', 0, 1.2, 'nécrotique', "vitesse réduite de 2 cases jusqu'à la fin de son prochain tour", true);
      }
    },
  },
  guetteur: {
    nom: 'Guetteur de saumure', pluriel: 'Guetteurs de saumure', taille: 'Moyenne, 1 case, flotte', poids: 1, pvM: 0.7, caM: -1, degatsM: 1, init: 1,
    js: { dex: 'mid', sag: 'mid' }, res: ['acide'], vul: ['foudre'], imm: [],
    allure: "Une outre translucide qui flotte à hauteur d'épaule, remplie d'une saumure où tourne un œil unique.",
    signe: 'Son outre fuit et laisse une traînée de saumure.', mort: "Il crève et se vide d'un coup sur le sol.",
    tour(T) {
      const p = T.n % 3;
      const cible = "le PJ le plus éloigné de lui qu'il voit, à 12 cases ou moins";
      T.move("S'il a un PJ à 2 cases ou moins, il s'en éloigne d'abord de 6 cases en flottant (il provoque des attaques d'opportunité).");
      if (p < 2) {
        T.atk('Jet de saumure', 1, 'acide', `Attaque à distance, portée 12 cases. Cible : ${cible}.`);
        if (p === 1) T.sign('Son corps gonfle et devient trouble.');
      } else {
        T.save('Éclatement de saumure', `sa cible (${cible}) et toute créature à 1 case d'elle`, 'Dextérité', 0, 1.1, 'acide', '', true);
      }
    },
  },
  chien: {
    nom: 'Chien de sel', pluriel: 'Chiens de sel', taille: 'Moyenne, 1 case', poids: 1, pvM: 0.85, caM: 0, degatsM: 1, init: 3,
    js: { dex: 'hi', for: 'mid' }, res: [], vul: [], imm: [],
    allure: 'Un molosse efflanqué au pelage raidi de sel, dont les crocs sont des éclats de cristal.',
    signe: 'Il glapit, la queue basse.', mort: "Il s'effondre et se brise comme une statue.",
    tour(T, m) {
      if (T.sang && !m.f) {
        m.f = 1;
        T.info('Blessé, il rompt le combat.');
        T.move("Se désengage et s'éloigne de 8 cases du PJ le plus proche. Il n'attaque pas ce tour.");
        return;
      }
      T.move("Court jusqu'à 8 cases vers le PJ qui a le moins de PV à 8 cases ou moins (à défaut, le plus proche).");
      if (T.n % 2 === 0) T.atk('Morsure', 1, 'perforant', 'Avantage si un autre chien de sel est adjacent à la cible.');
      else T.atk('Plaquage', 1, 'perforant', `Avantage si un autre chien de sel est adjacent à la cible. Si l'attaque touche : sauvegarde de Force DD ${T.B.dd}, sinon la cible est À terre.`);
    },
  },
  broyeur: {
    nom: 'Broyeur de galerie', pluriel: 'Broyeurs de galerie', taille: 'Grande, 2 × 2 cases', poids: 2, pvM: 1.7, caM: 2, degatsM: 1, init: 0, caSang: 2,
    js: { for: 'hi', con: 'hi', dex: 'lo' }, res: ['perforant'], vul: [], imm: [],
    allure: "Un cloporte de la taille d'un chariot, bardé de plaques de sel épaisses comme la main.",
    signe: 'Sa carapace se fend sur toute la longueur.', mort: 'Il se retourne sur le dos, pattes repliées, et ne bouge plus.',
    tour(T, m) {
      if (T.sang && !m.f) {
        m.f = 1;
        T.info('Sa carapace pend en plaques. Il devient frénétique.');
      }
      T.cond(`Si sa cible (${PROCHE}) est à 4 cases ou plus, en ligne droite et sans obstacle :`);
      T.move("Charge jusqu'à 8 cases en ligne droite.");
      T.atk('Bélier', 1.4, 'contondant', `Si l'attaque touche : sauvegarde de Force DD ${T.B.dd}, sinon la cible est repoussée d'1 case et À terre.`);
      T.cond('Sinon :');
      T.move('Avance de 5 cases vers sa cible.');
      T.atk('Mandibules', 1.1, 'tranchant');
      if (T.sang) T.atk('Mandibules, seconde attaque', 1.1, 'tranchant');
    },
  },
  lueur: {
    nom: 'Lueur-des-fonds', pluriel: 'Lueurs-des-fonds', taille: 'Petite, 1 case, vole', poids: 1, pvM: 0.55, caM: 2, degatsM: 1, init: 4,
    js: { dex: 'hi', sag: 'mid' }, res: ['contondant', 'perforant', 'tranchant'], vul: ['radiant'], imm: ['poison'],
    allure: "Une flamme verdâtre sans mèche ni chaleur, qui dérive lentement puis file d'un coup.",
    signe: 'Sa lumière vacille.', mort: "Elle s'éteint avec un soupir.",
    tour(T) {
      const cible = "le PJ le plus isolé (le moins d'alliés à 2 cases ou moins ; égalité : le plus proche)";
      if (T.n % 2 === 0) {
        T.move(`Vole jusqu'à 8 cases vers ${cible}, à travers les créatures au besoin.`);
        T.atk('Toucher glacé', 1, 'froid');
        T.move("Puis s'éloigne de 4 cases sans provoquer d'attaque d'opportunité.");
        T.sign("Elle se met à pulser lentement, d'une lumière chaude et accueillante.");
      } else {
        T.save('Appel des fonds', `sa cible (${cible}), si elle la voit à 12 cases ou moins`, 'Sagesse', 0, 0.9, 'psychique', "la cible utilise sa réaction pour avancer de 4 cases droit vers la lueur, en provoquant des attaques d'opportunité", true, 1);
        T.move("Puis s'éloigne de 4 cases sans provoquer d'attaque d'opportunité.");
      }
    },
  },
  mere: {
    nom: 'La Mère-Saline', pluriel: 'La Mère-Saline', taille: 'Très grande, 3 × 3 cases', poids: 4, pvM: 1, solo: 1.15, caM: 2, degatsM: 1, init: 1, tpr: 2, caSang: 2,
    js: { for: 'hi', con: 'hi', sag: 'hi', dex: 'lo' }, res: ['acide'], vul: ['tonnerre'], imm: ['poison'],
    allure: "Une masse de cristaux gris haute comme deux hommes, d'où sortent des bras de sel articulés. Elle respire.",
    signe: 'Sa gangue de cristal se fissure de haut en bas.', mort: 'Elle se fend en deux dans un craquement qui fait trembler la caverne.',
    tour(T, m) {
      if (T.sang && !m.f) {
        m.f = 1;
        T.info("Sa gangue vole en éclats et elle s'arrache du sol. Elle se déplace désormais de 6 cases et devient plus facile à toucher.");
      }
      const vitesse = T.sang ? 6 : 3;
      const c = T.n % 4;
      if (c === 0) {
        T.move(`Se déplace de ${vitesse} cases vers ${PROCHE}.`);
        T.atk('Fléau de cristal', 1.2, 'contondant', 'Allonge 2 cases. Cible : le PJ le plus proche.');
        T.atk('Fléau de cristal', 1.2, 'contondant', "Allonge 2 cases. Cible : le dernier PJ qui l'a blessée (à défaut, le même).");
      } else if (c === 1) {
        T.spawn('rampe', T.np >= 6 ? 3 : 2);
        T.sign('Le sol tremble. La saumure reflue vers elle et le niveau monte autour de ses racines.');
      } else if (c === 2) {
        T.save('Marée de saumure', `toutes les créatures à ${T.sang ? 5 : 4} cases ou moins d'elle, sauf ses rampe-sel`, 'Constitution', 1, 1.5, 'acide', 'la cible est repoussée de 2 cases', true);
      } else {
        T.move(`Se déplace de ${vitesse} cases vers le PJ le plus éloigné qu'elle peut atteindre.`);
        T.atk('Racine de sel', 1.1, 'contondant', `Allonge 3 cases. Si l'attaque touche : la cible est Agrippée (évasion DD ${T.B.dd}) et tirée de 2 cases vers elle.`);
      }
    },
  },
  peseur: {
    nom: 'Le Peseur', pluriel: 'Le Peseur', taille: 'Moyenne, 1 case', poids: 4, pvM: 1, solo: 0.6, caM: 1, degatsM: 1, init: 2, tpr: 2,
    js: { sag: 'hi', cha: 'hi', con: 'mid' }, res: ['nécrotique', 'psychique'], vul: [], imm: ['poison'],
    allure: "Un vieil homme à la peau de sel, voûté sous une balance de bronze plus grande que lui.",
    signe: 'Un plateau de sa balance se décroche et roule au sol.', mort: "Il se dissout en une pluie fine. La balance reste debout, à l'équilibre.",
    tour(T) {
      if (T.n % 2 === 0) {
        T.move(`Glisse jusqu'à 6 cases vers ${PROCHE}.`);
        T.atk('Plateau de bronze', 1.3, 'contondant', "Si l'attaque touche : la cible est repoussée de 2 cases.");
      } else {
        T.save('Pesée', 'le PJ qui porte le plus de richesses sur lui, à 12 cases ou moins', 'Sagesse', 0, 1.2, 'force', "la cible ne peut pas s'éloigner du Peseur jusqu'à la fin de son prochain tour", true, 1);
      }
    },
  },
};

/** Compositions de rencontre : type de monstre et part du budget. */
export const GABARITS: Record<string, [string, number][]> = {
  nuee: [['rampe', 0.6], ['saunier', 0.4]],
  equipe: [['saunier', 0.7], ['rampe', 0.3]],
  meute: [['chien', 1]],
  embuscade: [['guetteur', 0.5], ['chien', 0.5]],
  galerie: [['broyeur', 0.6], ['rampe', 0.4]],
  lueurs: [['lueur', 0.5], ['saunier', 0.5]],
  gardes: [['broyeur', 0.5], ['guetteur', 0.5]],
};
export const GABARITS_FACILES = ['nuee', 'equipe', 'meute'];
export const GABARITS_DURS = ['embuscade', 'galerie', 'lueurs', 'gardes', 'meute', 'equipe'];
/** Le boss et son escorte : un par tranche de 3 PJ. */
export const BOSS = { type: 'mere', escorte: 'rampe' };

export const SALLES: { n: string; f: TypeDecor; t: string }[] = [
  { n: 'Salle des treuils', f: 'pilier', t: "Deux grands treuils de bois dominent la salle. Leurs câbles plongent dans un puits bouché par un bloc de sel gris. Quelque chose a griffé les montants à hauteur d'homme." },
  { n: 'Galerie des bassins', f: 'bassin', t: 'Le sol est creusé de bassins peu profonds où stagne une saumure laiteuse. Chaque pas fait craquer une croûte de sel.' },
  { n: 'Réfectoire des sauniers', f: 'eboulis', t: "De longues tables, des écuelles pleines d'une bouillie pétrifiée. Les bancs sont renversés du même côté, comme si tout le monde s'était levé d'un coup." },
  { n: 'Dépôt des wagonnets', f: 'wagon', t: "Des wagonnets chargés de sel brut attendent sur trois voies. L'un d'eux a déraillé et barre à moitié le passage." },
  { n: 'Chapelle Sainte-Barbe', f: 'pilier', t: 'Une niche taillée dans le sel abrite la statue de la patronne des mineurs. Des dizaines de lampes éteintes sont alignées à ses pieds.' },
  { n: "Chambre d'évaporation", f: 'bassin', t: 'De larges poêles de plomb reposent sur des foyers froids. Les murs suintent et de fines stalactites blanches pendent du plafond.' },
  { n: 'Carrière aux piliers', f: 'pilier', t: "La salle a été taillée en laissant d'épais piliers de sel pour porter le toit. La lumière s'y perd et revient de partout à la fois." },
  { n: 'Magasin aux outils', f: 'wagon', t: "Pics, masses et paniers sont rangés avec soin le long des murs. Un registre gonflé d'humidité est resté ouvert sur un pupitre." },
  { n: "Puits d'aérage", f: 'eboulis', t: "Un courant d'air froid descend d'une cheminée verticale. Il fait danser la poussière de sel et porte par moments un bruit de grattement." },
];
export const ENTREE = { n: 'La descenderie', t: "Un plan incliné s'enfonce sous la colline entre deux rails rouillés. L'air a un goût de sel et de vase. Tout en bas, une lueur verdâtre palpite puis s'éteint." };
export const COEUR = { n: 'Le Cœur de saumure', t: 'La galerie débouche sur une caverne naturelle. Au centre, une masse de cristaux gris, haute comme deux hommes, respire. Des racines de sel plongent dans une eau noire qui clapote sans vent.' };
export const INTRO = "Depuis dix jours, plus personne ne remonte de la saline de Salvenac. Le dernier wagonnet est revenu seul, rempli d'une saumure noire. Le bourg vous paie pour descendre, comprendre ce qui se passe et y mettre fin.";
export const FIN = "La saumure noire s'éclaircit et reflue vers les profondeurs. Dans les galeries, les dernières créatures s'effritent en tas de sel. Il ne vous reste qu'à remonter : Salvenac vous attend en haut de la descenderie.";

export const OBJETS: Objet[] = [
  { n: 'Potion de soins', t: 'Action bonus pour la boire : rend 2d4 + 2 PV.' },
  { n: 'Fiole de saumure vive', t: "Action : à lancer jusqu'à 4 cases. Toute créature à 1 case du point d'impact fait une sauvegarde de Dextérité DD 13 : 3d6 dégâts d'acide, moitié si réussie." },
  { n: 'Potion de soins', t: 'Action bonus pour la boire : rend 2d4 + 2 PV.' },
  { n: 'Sel de veille', t: "Action bonus : à respirer. Met fin aux états Charmé et Effrayé sur soi, et donne l'avantage à la prochaine sauvegarde de Sagesse dans l'heure." },
  { n: 'Lampe de saunier', t: "Une seule utilisation, 1 heure. Lumière vive sur 6 cases : les ennemis qui s'y trouvent ne peuvent pas se cacher et les jets de Perception du groupe ont l'avantage." },
  { n: 'Potion de soins supérieure', t: 'Action bonus pour la boire : rend 4d4 + 4 PV.' },
];
export const OBJET_BOSS: Objet = { n: 'Éclat de la Mère', t: "Un cristal tiède. Serti sur une arme pendant un repos court, il en fait une arme +1 (jets d'attaque et de dégâts)." };
export const CLEF: Objet = { n: 'Clef du contremaître', t: 'Ouvre les portes verrouillées de la saline.' };

export const PIEGES: Record<string, DefPiege> = {
  fosse: {
    n: 'Plancher pourri', vu: 'Les planches du sol sont gorgées de saumure et ploient sous le poids. Dessous, on devine le vide.', parade: 'Outils de voleur ou Force pour jeter une passerelle',
    declenche: 'Le plancher cède sous le PJ en tête de marche.', qui: 'le PJ en tête de marche', carac: 'Dextérité', type: 'contondant', echec: 'il chute de 3 mètres et se retrouve À terre au fond', moitie: false, mult: 1.5,
  },
  gaz: {
    n: 'Poche de grisou', vu: "Une odeur d'œuf, et la flamme des lanternes qui bleuit : du gaz s'échappe d'une fissure au ras du sol.", parade: 'Outils de voleur ou Survie pour colmater la fissure',
    declenche: 'Une flamme touche la poche de gaz. Une déflagration sourde emplit la salle.', qui: 'tous les PJ dans la salle', carac: 'Constitution', type: 'poison', echec: 'la cible est Empoisonnée pendant 1 minute (nouvelle sauvegarde à la fin de chacun de ses tours)', moitie: true, mult: 1.3,
  },
  stalactites: {
    n: 'Voûte fissurée', vu: 'Au plafond, des stalactites de sel grosses comme le bras ne tiennent plus que par un fil. Le moindre choc au centre de la salle les décrochera.', parade: 'Longer les murs en silence : Discrétion de groupe',
    declenche: "Un craquement, puis une pluie de pieux de sel s'abat au milieu de la salle.", qui: "les deux premiers PJ dans l'ordre de marche", carac: 'Dextérité', type: 'perforant', echec: '', moitie: true, mult: 1.6,
  },
};

/** Ce que le plan d'Odran indique pour une salle pas encore visitée. */
export const INDICE: Record<Genre, string> = { combat: 'monstres', boss: 'le cœur', piege: 'danger', rencontre: "quelqu'un", entree: 'entrée' };

/** Textes des rencontres. Les effets sont dans le moteur (moteur/partie.ts). */
export const RENCONTRES = {
  odran: {
    titre: 'Odran, saunier',
    accroche: "Derrière un wagonnet renversé, un homme hirsute braque sur vous une arbalète qui tremble. « N'approchez pas ! Vous êtes… vous êtes des vrais ? Parlez ! Les creux, ça ne parle pas. »",
    gagne: "Odran baisse son arbalète et s'effondre contre le wagonnet. Il vous tend la clef du contremaître, puis griffonne un plan des galeries sur une planche : la carte montre désormais ce qui vous attend. « Les crabes, tapez-les à la masse. Ça casse comme du verre. »",
    plie: "Odran jette la clef du contremaître à vos pieds et recule dans l'ombre sans un mot de plus. Vous n'en tirerez rien d'autre.",
    laisse: 'Vous le laissez à sa barricade. Il vous suit du regard, arbalète levée.',
    fuite: "Puis Odran se glisse dans une faille trop étroite pour le suivre.",
    indice: { type: 'rampe', degats: 'contondant' },
  },
  peseur: {
    titre: 'Le Peseur',
    accroche: "Un vieil homme à la peau de sel se tient près d'une balance de bronze plus grande que lui. « Tout ce qui sort de la mine est pesé. Tout ce qui y entre aussi. Laissez votre part, et je vous dirai ce que pèse ce qui dort en bas. »",
    gagne: "« Ce qui dort en bas est né d'un silence trop long. Le fracas la fend : le tonnerre est votre ami. »",
    triche: '« On ne triche pas avec la balance. » Le prix vient de doubler.',
    laisse: "Le Peseur s'incline et vous regarde partir. « Vous repasserez. Tout le monde repasse. »",
    indice: { type: 'mere', degats: 'tonnerre' },
  },
};

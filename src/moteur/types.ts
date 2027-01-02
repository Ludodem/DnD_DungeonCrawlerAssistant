/* Les formes de données du moteur. Tout ce qui est dans une Partie se sérialise en JSON : c'est la sauvegarde. */

/** Une sortie de salle : une porte dans un mur (nord, est, sud, ouest), ou un escalier vers le niveau du dessus (H) ou du dessous (B). */
export type Dir = 'N' | 'E' | 'S' | 'O' | 'H' | 'B';
/** `calme` : une salle sans danger, avec une curiosité qui rapporte quelque chose à qui s'y arrête. `vide` : une salle de passage, sans rien d'important à première vue. */
export type Genre = 'entree' | 'combat' | 'boss' | 'piege' | 'rencontre' | 'calme' | 'vide';
/** Ce qu'une curiosité rapporte : le tracé du niveau, un point faible, un abri sûr, une réserve. */
export type Effet = 'plan' | 'savoir' | 'abri' | 'reserve';
export type Carac = 'for' | 'dex' | 'con' | 'int' | 'sag' | 'cha';
export type Force = 'hi' | 'mid' | 'lo';
/** Ce qu'une case peut contenir. Chaque thème leur donne un nom (pilier de sel, sarcophage…). */
export type TypeDecor = 'obstacle' | 'difficile' | 'abri' | 'danger';
export type Savoir = 'vul' | 'res' | 'imm';

export interface Reglages {
  theme: string;
  n: number;
  niveau: number;
  difficulte: 'doux' | 'std' | 'rude';
  longueur: 'court' | 'moyen' | 'long' | 'expedition';
  graine: string;
}

export interface Porte {
  vers: number;
  /** Case de la porte le long de son mur. */
  pos: number;
  verrou: boolean;
  /** Un passage dérobé : tant que la table ne l'a pas trouvé (`trouvee`), il n'apparaît nulle part. `dd` : la fouille à réussir. */
  secret?: boolean;
  trouvee?: boolean;
  dd?: number;
}
export interface Decor {
  t: TypeDecor;
  x: number;
  y: number;
  /** Encombrement en cases, pour un meuble plus grand qu'une case (1 par défaut). */
  l?: number;
  h?: number;
}
/** Une zone rectangulaire plus haute ou plus basse que le sol de la salle. */
export interface Zone {
  t: 'haut' | 'bas';
  nom: string;
  x: number;
  y: number;
  l: number;
  h: number;
  /** En mètres : 1,5 (une marche haute) ou 3 (il faut l'escalier, ou grimper). */
  hauteur: number;
  /** Cases de la zone par où l'on passe sans grimper. */
  escaliers: [number, number][];
}
export type Rarete = 'commun' | 'peu commun' | 'rare' | 'très rare';
export interface Objet {
  n: string;
  t: string;
  rarete?: Rarete;
}
export interface Lot {
  or: number;
  objets?: Objet[];
  /** Ancienne forme, encore lue dans les parties déjà enregistrées. */
  objet?: Objet | null;
  pris?: boolean;
  /** Pour une cache : le résultat de fouille à atteindre. */
  dd?: number;
}

/** Une ligne de ce que fait un monstre à son tour, jets déjà lancés. */
export type Ligne =
  | { k: 'move' | 'info' | 'sign' | 'if'; t: string }
  | { k: 'atk'; nom: string; d1: number; d2: number; bonus: number; degats: number; critique: number; type: string; note: string; plus?: { degats: number; critique: number; type: string }; sort?: boolean; en?: string }
  | { k: 'save'; nom: string; zone: string; carac: string; dd: number; degats: number; type: string; echec: string; moitie: boolean; sort?: boolean; en?: string };

export interface Monstre {
  id: string;
  /** « thème.châssis », par exemple saline.meute. */
  type: string;
  /** Ce qui est écrit sur le pion : A1, B2… */
  label: string;
  pv: number;
  pvMax: number;
  /** Nombre de tours déjà joués : c'est lui qui fait avancer le script. */
  tour: number;
  /** Tours joués pendant le round en cours. */
  joue: number;
  dernier: Ligne[] | null;
  msg: string;
  note: string;
  pos: [number, number] | null;
  mort?: boolean;
  parti?: boolean;
  /** Mémoire libre du script (palier déjà franchi, repli déjà fait…). */
  f?: number;
  /** CR estimé et XP, notés à l'apparition du monstre. */
  cr?: string;
  xp?: number;
  /** Correction de la table pour le bilan : compté comme vaincu ou non, quoi qu'ait vu l'outil. */
  compte?: boolean;
  /** Le sort sur lequel il se concentre. Le blesser peut rompre sa concentration. */
  conc?: string;
  /** Mémoire chiffrée du script : usages déjà dépensés, réaction en cours. */
  mem?: Record<string, number>;
  /** Sa réaction du round est dépensée. Elle revient au début de son tour. */
  reaction?: boolean;
  /** Ce que sa réaction a produit (une attaque d'opportunité), affiché jusqu'à son prochain tour. */
  reac?: Ligne[];
  /** Numéro, unique dans la partie, de son dernier tour et de sa dernière réaction : c'est à lui que se rattache qui a été touché. */
  refTour?: number;
  refReac?: number;
  /** Les coups (`id` des faits) que le personnage en train d'agir vient de lui porter : affichés sous la saisie, rangés à la fin de son tour. */
  frais?: number[];
  /** Il vient de jouer et la table règle encore son tour : il garde la main tant qu'elle ne l'a pas validé. */
  enCours?: boolean;
  /** Le détail de son dernier tour est replié : la table est passée à autre chose. */
  plie?: boolean;
}

export interface Combat {
  /** Numéro du combat dans la partie, pour le journal. Une patrouille dans la même salle ouvre un nouveau numéro. */
  num?: number;
  round: number;
  monstres: Monstre[];
  inits: Record<string, number>;
  lettres: Record<string, string>;
  comptes: Record<string, number>;
  seq: number;
  fini: boolean;
  /** Les ennemis ont surpris le groupe : désavantage à l'initiative des personnages. */
  surprise?: boolean;
  /** Combat fini et rangé par la table : sa carte se réduit à une ligne. */
  range?: boolean;
  /** Les personnages qui ont fait 20 naturel à l'initiative : ils jouent avant tout le monde. */
  critsPj?: Record<string, boolean>;
  /** L'initiative des personnages, saisie par la table ; ceux qui ont fini leur tour ce round ; ceux qui ont dépensé leur réaction. */
  initsPj?: Record<string, number>;
  jouesPj?: Record<string, boolean>;
  reacPj?: Record<string, boolean>;
  /** Celui à qui la table a donné la main, hors de l'ordre proposé. */
  courant?: string;
  /** Le combattant actif au dernier passage de main, pour repérer quand il change. */
  actif?: string;
  /** Une Bénédiction en cours : qui la maintient, qui en profite. */
  benis?: { par: string; ids: string[] };
}

/** Un coffre en vue dans la salle : on sait qu'il est là, il reste à l'ouvrir. */
export interface Coffre {
  genre: 'simple' | 'verrou' | 'piege';
  ouvert: boolean;
  lot: Lot;
  /** Ce qui s'est passé à l'ouverture. */
  resultat?: string;
  /** Le piège, s'il s'est déclenché. */
  piege?: { dd: number; degats: number };
}

export interface Rencontre {
  /** Le rescapé aide le groupe ; le gardien fait payer le passage. */
  id: 'rescape' | 'gardien';
  etape: 'debut' | 'combat' | 'fini';
  issue?: string;
  double?: boolean;
  tente?: boolean;
  note?: string;
}
export interface Piege {
  id: string;
  etape: 'question' | 'vu' | 'declenche' | 'fini';
  degats?: number;
  dd?: number;
}

export interface Salle {
  /** Le niveau du donjon où se trouve la salle : 0 pour celui de l'entrée, puis 1, 2… en s'en éloignant. */
  etage?: number;
  /** La curiosité d'une salle calme. `cle`, `degats` : le point faible qu'elle apprend. */
  curiosite?: { effet: Effet; etape: 'debut' | 'fini'; dd: number; issue?: string; cle?: string; degats?: string; or?: number };
  /** La scène d'une salle calme : ce que la table a déjà appris (`vus`, par rang de sujet), puis ce qu'elle a décidé. */
  scene?: { id: string; etape: 'debut' | 'fini'; vus: Record<number, 'dit' | 'rate'>; choix?: number; issue?: string; or: number; savoir?: { cle: string; degats: string } };
  /** Ce que d'anciens choix ont changé ici : des textes à lire en entrant. */
  echos?: string[];
  /** Un corps gît ici (son rang dans `corps` du thème). */
  corps?: { i: number; fouille: boolean; or: number };
  /** Une partie de ce que le rite du donjon demande pousse ici (son rang dans `rite.pieces`). */
  piece?: { i: number; prise: boolean; perdue?: boolean; lien?: 'dit' | 'rate' };
  /** Un repos court pris ici ne peut pas être interrompu. */
  abri?: boolean;
  /** Les passages dérobés que la fouille de cette salle a fait trouver. */
  passages?: Dir[];
  /** Une très grande salle, où l'on se bat de loin : une par expédition. */
  vaste?: boolean;
  id: number;
  /** Position sur la carte du donjon. */
  x: number;
  y: number;
  portes: Partial<Record<Dir, Porte>>;
  profondeur: number;
  genre: Genre;
  nom: string;
  texte: string;
  gabarit?: string;
  /** Combat surprenant : le rôle du monstre spécial qui s'y ajoute (lanceur de sorts, meneur…). */
  special?: string;
  butin: Lot | null;
  cache: Lot | null;
  coffre?: Coffre;
  rencontre?: Rencontre;
  piege?: Piege;
  /** Largeur et hauteur en cases. */
  l: number;
  h: number;
  /** Pour la première salle : par où le groupe arrive de l'extérieur. */
  entree?: { dir: Dir; pos: number };
  /** Le plan retenu (vide, piliers, estrade…) et son relief de 0 (nue) à 3 (très construite). */
  plan: string;
  relief: number;
  decors: Decor[];
  zones: Zone[];
  /** Le nom de chaque élément de décor dans cette salle. */
  noms: Record<TypeDecor, string>;
  exploree: boolean;
  faite: boolean;
  ordre?: number;
  combat?: Combat;
  echellePv?: number;
  fouillee?: boolean;
  trouve?: string;
}

/** Un personnage du groupe, saisi à la préparation. */
export interface Perso {
  id: string;
  nom: string;
  joueur?: string;
  /** Le dernier type de dégâts qu'il a infligé : proposé d'office à son prochain coup. */
  type?: string;
}

/** Un état qui pèse sur un personnage. `ref` : posé par l'outil, d'après l'attaque de monstre qui l'a causé. */
export interface EtatPj {
  id: number;
  nom: string;
  /** Ce que disait l'attaque : la durée, la façon d'y mettre fin. */
  detail?: string;
  source?: string;
  ref?: string;
}

/** Où et quand un fait s'est produit. `combat` : le numéro du combat (0 hors combat). */
interface Lieu {
  salle: number;
  combat: number;
  round: number;
}
/**
 * Le journal de la partie, pour les statistiques des personnages. `pj` absent : la table n'avait désigné personne.
 * `attaque` regroupe les dégâts d'une même attaque (une boule de feu sur trois ennemis : trois faits, une attaque).
 */
/**
 * Un coup porté à un ennemi. `id` le désigne pour l'effacer ou le réattribuer ; `mid` est le pion touché, `retire`
 * les PV que ce coup lui a réellement ôtés (ce qu'on lui rend si on l'efface), `fatal` dit qu'il l'a achevé.
 */
export type FaitDegats = Lieu & { k: 'degats'; id?: number; mid?: string; retire?: number; fatal?: boolean; pj?: string; attaque: number; nom?: string; cible: string; type: string; saisi: number; montant: number; effet?: Savoir };
export type Fait =
  | FaitDegats
  | (Lieu & { k: 'tue'; pj?: string; cible: string; nom: string; cr: string; xp: number })
  | (Lieu & { k: 'subi'; pj: string; montant: number; source?: string; ref?: string; cran?: 1 | 2; ajuste?: boolean })
  | (Lieu & { k: 'soin'; pj: string; montant: number })
  | (Lieu & { k: 'ko'; pj: string });

export interface Partie {
  v: 2;
  reglages: Reglages;
  salles: Salle[];
  ici: number;
  /** Mur par lequel le groupe est entré dans la salle courante. */
  depuis: Dir | null;
  or: number;
  butin: { n: string; t: string; salle: string }[];
  clef: boolean;
  plan: boolean;
  /** Ce que la table a découvert sur chaque type de monstre. */
  connu: Record<string, Record<string, Savoir>>;
  gagne: boolean;
  annonce: string;
  ordre: number;
  arbitre: boolean;
  /** Le groupe est sorti du donjon : on affiche le bilan. */
  sorti?: boolean;
  /** Les suites de ses choix qui attendent encore le groupe, au cœur du donjon ou à la sortie. */
  echos?: { ou: 'coeur' | 'sortie'; t: string; effet?: 'allie' | 'renfort'; chassis?: string; or?: number; fait?: boolean }[];
  /** Celles qui l'ont rattrapé à la sortie. */
  echosSortie?: string[];
  /** Le rite accompli au cœur du donjon : ce qui a été donné, par qui, et ce qui en est sorti. */
  rite?: { dons: Don[]; qui?: string; issue: Issue; texte: string };
  /** Les niveaux dont le groupe a trouvé le tracé. */
  etagesConnus?: number[];
  /** Patrouilles déjà attirées par les fouilles. */
  patrouilles?: number;
  /** Le compteur qui numérote les coups portés aux ennemis. */
  seqFait?: number;
  /** Le compteur qui numérote les tours et les réactions des ennemis, d'un bout à l'autre de la partie. */
  seqCoup?: number;
  /** Les états en cours, par personnage, et le compteur qui les numérote. */
  etats?: Record<string, EtatPj[]>;
  seqEtat?: number;
  /** Repos courts pris dans le donjon, et le risque de patrouille choisi par la table (sur 6, 2 par défaut). */
  repos?: number;
  risqueRepos?: number;
  /** Le groupe, et le personnage désigné : c'est à lui que vont les dégâts infligés, subis, les soins. */
  persos?: Perso[];
  choisi?: string;
  journal?: Fait[];
  /** Compteurs : combats lancés, attaques notées. */
  combats?: number;
  attaques?: number;
  derniereAttaque?: { id: number; pj?: string; combat: number; round: number };
}

export interface Base {
  atk: number;
  dd: number;
  ca: number;
  pv: number;
  degats: number;
  hi: number;
  mid: number;
  lo: number;
}

/** Ce qu'un script de monstre peut faire pendant son tour. */
export interface CtxTour {
  n: number;
  /** Vrai à la moitié des PV ou moins. */
  sang: boolean;
  L: number;
  np: number;
  B: Base;
  move(t: string): void;
  info(t: string): void;
  sign(t: string): void;
  cond(t: string): void;
  atk(nom: string, mult: number, type: string, note?: string): void;
  /** `cibles` : nombre de cibles pour estimer la puissance du monstre (2 par défaut, une zone). */
  save(nom: string, zone: string, carac: string, ddMod: number, mult: number, type: string, echec: string, moitie: boolean, cibles?: number): void;
  /** Fait surgir des renforts du même thème, désignés par leur châssis. */
  spawn(chassis: string, n: number): void;

  /* --- pour les monstres à valeurs fixes (blocs du SRD) --- */
  /** Mémoire du monstre d'un tour à l'autre : usages déjà dépensés. */
  mem: Record<string, number>;
  /** Le sort sur lequel il se concentre en ce moment. */
  conc?: string;
  /** Vrai si un de ses alliés est à la moitié de ses PV ou moins. */
  allieBlesse: boolean;
  /** Une attaque à bonus et dés explicites : jusqu'à deux lots de dégâts [dés, type]. */
  frappe(nom: string, bonus: number, degats: [string, string][], note?: string): void;
  /** Une sauvegarde à DD explicite ; `des` nul pour un effet sans dégâts ; `cibles` comme pour save(). */
  jet(nom: string, zone: string, carac: string, dd: number, des: string | null, type: string, echec: string, moitie: boolean, cibles?: number): void;
  /** Commence à se concentrer sur un sort (et lâche le précédent). */
  concentrer(nom: string): void;
  /** Bénit jusqu'à trois créatures : lui et deux alliés. L'outil ajoute ensuite 1d4 à leurs jets. */
  benir(): void;
  /** Soigne l'allié le plus blessé. */
  soigner(nom: string, des: string): void;
}

/** Les valeurs d'un monstre repris tel quel du SRD : elles ne suivent pas le niveau du groupe. */
export interface Fixe {
  pv: number;
  ca: number;
  cr: string;
  xp: number;
  init: number;
  js: Record<Carac, number>;
}

/** L'habillage d'un bloc du SRD dans un thème. */
export interface PeauBloc {
  nom: string;
  pluriel: string;
  allure: string;
  signe: string;
  mort: string;
  signes?: string[];
  /** Sert une puissance mauvaise : ses dégâts sacrés deviennent nécrotiques. */
  sombre?: boolean;
}

export interface DefMonstre {
  nom: string;
  pluriel: string;
  taille: string;
  /** Poids dans le budget d'une rencontre. */
  poids: number;
  pvM: number;
  caM: number;
  degatsM: number;
  init: number;
  /** Tours par round (2 pour un adversaire seul). */
  tpr?: number;
  /** Adversaire seul : PV multipliés par ce facteur et par le nombre de PJ. */
  solo?: number;
  /** Baisse de CA à la moitié des PV. */
  caSang?: number;
  /** Combat à distance : commence sur les hauteurs quand la salle en a. */
  distance?: boolean;
  /** Valeurs fixes, pour un monstre repris du SRD. */
  fixe?: Fixe;
  /** Ce que l'arbitre doit appliquer en permanence (aura, réaction…). */
  traits?: string[];
  /** Nombre de fois où il peut lever un Bouclier en réaction. */
  bouclier?: number;
  js: Partial<Record<Carac, Force>>;
  res: string[];
  vul: string[];
  imm: string[];
  allure: string;
  signe: string;
  mort: string;
  tour(T: CtxTour, m: Monstre): void;
}

/** L'habillage d'un châssis de monstre dans un thème : son apparence, ses mots, ses faiblesses. */
export interface Peau {
  nom: string;
  pluriel: string;
  allure: string;
  /** Ce qu'on voit quand il passe sous la moitié de ses PV. */
  signe: string;
  mort: string;
  taille?: string;
  /** Noms de ses attaques, dans l'ordre attendu par le châssis. */
  a: string[];
  /** Type de dégâts de chaque attaque. */
  types: string[];
  /** Caractéristique de sauvegarde de ses attaques de zone, si elle diffère de celle du châssis. */
  jets?: string[];
  /** Signes annonciateurs et changements d'état, dans l'ordre attendu par le châssis. */
  signes?: string[];
  /** Précision sur sa façon de se déplacer. */
  dep?: string;
  /** Ce qu'on voit quand il fait surgir des renforts. */
  ponte?: string;
  /** Pour un lanceur de sorts : l'école où il puise (voir traditions.ts). */
  tradition?: string;
  res?: string[];
  vul?: string[];
  imm?: string[];
}

export interface DefPiege {
  n: string;
  vu: string;
  parade: string;
  declenche: string;
  qui: string;
  carac: string;
  type: string;
  echec: string;
  moitie: boolean;
  mult: number;
}

/** Un type de salle d'un thème : de quoi écrire sa description et choisir son plan. */
/** Ce que le rite d'un donjon donne, du meilleur au pire. */
export type Issue = 'entier' | 'diminue' | 'fragile' | 'echec';
export type Don = 'butin' | 'objet' | 'serment';
export interface Rite {
  /** Le nom de ce qu'on rassemble, pour le compteur. */
  quoi: string;
  /** Les parties : leur nom, et la phrase qui montre l'endroit où chacune pousse. */
  pieces: { n: string; t: string }[];
  /** Ce qu'on lit en prenant une partie. */
  prise: string;
  /** À quoi sert le cœur du donjon, dit simplement. */
  berceau: string;
  /** Les dons possibles : leur nom, ce qu'ils coûtent, et ce qu'on lit quand on les fait (`{qui}` : celui qui s'engage). */
  dons: Record<Don, { nom: string; cout: string; t: string }>;
  /** Le corps qui se forme, puis ce qui s'ensuit, selon l'issue. */
  corps: Record<Exclude<Issue, 'echec'>, string>;
  suite: Record<Exclude<Issue, 'echec'>, string>;
  /** Rien à éveiller ; puis : rien d'offert. */
  rien: string;
  sansDon: string;
  /** Ce qu'on comprend d'un lieu où pousse une partie, sur un test. */
  lien: { test: string; dd: number; r: string; rate: string };
  /** Ce qu'il reste d'une partie détruite. */
  perdue: string;
  /** Ce que le donjon laisse derrière lui, vu de dehors, selon l'issue. */
  dehors: Record<Issue, string>;
}

/** Où une salle a sa place dans le donjon : près de l'entrée, ou près du cœur. Sans rien : partout. */
export type Place = 'seuil' | 'fond';

/** Ce qu'un choix de la table entraîne. Un écho ne revient que plus tard : au cœur du donjon, ou à la sortie. */
export type Suite =
  | { quoi: 'or'; k: number }
  | { quoi: 'savoir'; cle?: string; degats?: string }
  | { quoi: 'plan' }
  | { quoi: 'clef' }
  | { quoi: 'alerte' }
  | { quoi: 'paix' }
  /** Une partie du rite, pas encore prise, est détruite ailleurs dans le donjon. */
  | { quoi: 'perte' }
  | { quoi: 'echo'; ou: 'coeur' | 'sortie'; t: string; effet?: 'allie' | 'renfort'; chassis?: string; or?: number };

/** Une scène de salle calme : une situation ouverte, des sujets à creuser, des choix sans bonne réponse évidente. */
export interface DefScene {
  n: string;
  ou?: Place;
  /**
   * Une scène qui occupe la salle du seuil : la seule où mène l'entrée, par où tout le monde passe. Elle n'est pas
   * tirée au sort. Sans choix, c'est une chose à étudier.
   */
  lieu?: 'seuil';
  t: string;
  /** Ce qu'on peut demander ou regarder. Avec `test` : la réponse `r` si le test réussit, `rate` sinon. */
  sujets: { q: string; r: string; test?: string; dd?: number; rate?: string; suites?: Suite[] }[];
  /** `apres` : ce choix n'apparaît que si ce sujet (par son rang) a livré sa réponse. */
  choix: { nom: string; issue: string; apres?: number; suites?: Suite[] }[];
}

export interface TypeSalle {
  n: string;
  ou?: Place;
  /** Une pièce qu'on n'imagine pas immense : elle ne devient pas la très grande salle d'une expédition. */
  petit?: boolean;
  /** La phrase qui pose la salle. */
  t: string;
  /** Détails d'ambiance propres à cette salle : on en tire un. */
  details: string[];
  /** Les plans qui lui vont, parmi ceux du générateur. */
  plans: string[];
  noms?: Partial<Record<TypeDecor, string>>;
  haut?: string;
  bas?: string;
}

export interface Theme {
  id: string;
  titre: string;
  /** Une ligne pour le choisir. */
  resume: string;
  /** Le bouton de départ et le titre de la victoire. */
  verbe: string;
  victoire: string;
  intro: string;
  fin: string;
  entree: { n: string; t: string };
  coeur: { n: string; t: string; plan: string };
  salles: TypeSalle[];
  /** Les salles de passage d'une expédition dans un donjon étalé : un nom et une phrase, rien d'important à y trouver à première vue. */
  vides?: { n: string; t: string }[];
  /** Détails d'ambiance valables partout dans le donjon. */
  ambiances: string[];
  noms: Record<TypeDecor, string>;
  haut: string;
  bas: string;
  danger: { type: string; carac: string };
  /** Les monstres du thème, par châssis. */
  defs: Record<string, DefMonstre>;
  /** Les monstres repris du SRD, habillés pour ce thème. */
  blocs: Record<string, DefMonstre>;
  /** Les rôles spéciaux du thème : pour chacun, ses blocs du plus faible au plus fort. */
  speciaux: Record<string, string[]>;
  pieges: Record<string, DefPiege>;
  rescape: {
    titre: string;
    accroche: string;
    gagne: string;
    plie: string;
    laisse: string;
    /** Ce qui se passe si on le braque : une attaque part, de ce type de dégâts. */
    rate: string;
    rateType: string;
    fuite: string;
    indice: { chassis: string; degats: string };
    /** Ce qu'on apprend d'elle ou de lui à la sortie, selon la façon dont la rencontre a tourné. */
    dehors?: Partial<Record<'gagne' | 'plie' | 'laisse' | 'rate', string>>;
  };
  /** `sansFaveur` : payer le passage ne vaut aucun bienfait, seulement le passage et ce qu'il sait. */
  gardien: { titre: string; accroche: string; accepte: string; gagne: string; triche: string; laisse: string; indice: { chassis: string; degats: string }; sansFaveur?: boolean };
  clef: Objet;
  /** Le coffre du thème, avec son article (« un coffre de paie… »). */
  coffre: string;
  /** Détails qui trahissent une cache, glissés dans la description de la salle. */
  indices: string[];
  /** Les salles calmes, une par effet : leur nom, ce qu'on y voit, le test à tenter, ce qu'on y gagne. `abri` n'a pas de test. */
  curiosites: Record<Effet, { n: string; ou?: Place; t: string; test: string; reussite: string }>;
  /**
   * Des combats où le monstre spécial n'a pas d'escorte tirée du donjon : pour ce rôle, la composition entière
   * (châssis et part du budget), prise parmi les `defs` du thème. Sert aux gardiens, qui ne se mêlent à rien d'autre.
   */
  gardes?: Record<string, [string, number][]>;
  /** On se bat dès l'entrée : un combat de chauffe, à cette part de la cible d'XP. Il remplace un des combats du donjon. */
  chauffe?: number;
  /** Des corps que le groupe peut trouver, et fouiller : ce qu'on voit, ce qu'on trouve (`{or}` : la somme), et ce qu'il en reste à la sortie. */
  corps?: { t: string; fouille: string; or?: number; objets?: Objet[]; dehors?: string }[];
  /** Un donjon dont le but est un rite : des parties à rassembler dans ses salles, à déposer au cœur, contre un don. */
  rite?: Rite;
  /** Les scènes des salles calmes (`scenes.ts`). */
  scenes: Record<string, DefScene>;
  /**
   * La forme du donjon : on monte (H) ou on descend (B) de niveau en niveau, combien de salles par niveau et de
   * niveaux au plus, la grille d'un niveau, et la phrase qui signale l'escalier qui continue ou celui qui ramène. `niveaux` : le nom du premier niveau, de ceux du milieu
   * et du dernier, quand « étage » ou « sous-sol » ne conviennent pas.
   */
  forme: { sens: 'H' | 'B'; parEtage: number; max: number; l: number; h: number; etale?: boolean; suite: string; retour: string; niveaux?: [string, string, string] };
  /** La famille de tables d'objets magiques du DMG qui colle au thème. */
  famille: string;
}

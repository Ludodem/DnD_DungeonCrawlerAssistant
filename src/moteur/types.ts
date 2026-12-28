/* Les formes de données du moteur. Tout ce qui est ici se sérialise en JSON : c'est la sauvegarde. */

export type Dir = 'N' | 'E' | 'S' | 'O';
export type Genre = 'entree' | 'combat' | 'boss' | 'piege' | 'rencontre';
export type Carac = 'for' | 'dex' | 'con' | 'int' | 'sag' | 'cha';
export type Force = 'hi' | 'mid' | 'lo';
export type TypeDecor = 'pilier' | 'eboulis' | 'bassin' | 'wagon';
export type Savoir = 'vul' | 'res' | 'imm';

export interface Reglages {
  n: number;
  niveau: number;
  difficulte: 'doux' | 'std' | 'rude';
  longueur: 'court' | 'moyen' | 'long';
  graine: string;
}

export interface Porte {
  vers: number;
  /** Case de la porte le long de son mur. */
  pos: number;
  verrou: boolean;
}
export interface Decor {
  t: TypeDecor;
  x: number;
  y: number;
}
export interface Objet {
  n: string;
  t: string;
}
export interface Lot {
  or: number;
  objet: Objet | null;
  pris?: boolean;
  /** Pour une cache : le résultat de fouille à atteindre. */
  dd?: number;
}

/** Une ligne de ce que fait un monstre à son tour, jets déjà lancés. */
export type Ligne =
  | { k: 'move' | 'info' | 'sign' | 'if'; t: string }
  | { k: 'atk'; nom: string; d1: number; d2: number; bonus: number; degats: number; critique: number; type: string; note: string }
  | { k: 'save'; nom: string; zone: string; carac: string; dd: number; degats: number; type: string; echec: string; moitie: boolean };

export interface Monstre {
  id: string;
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
}

export interface Combat {
  round: number;
  monstres: Monstre[];
  inits: Record<string, number>;
  lettres: Record<string, string>;
  comptes: Record<string, number>;
  seq: number;
  fini: boolean;
}

export interface Rencontre {
  id: 'odran' | 'peseur';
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
  id: number;
  /** Position sur la carte du donjon. */
  x: number;
  y: number;
  portes: Partial<Record<Dir, Porte>>;
  profondeur: number;
  genre: Genre;
  nom: string;
  texte: string;
  decorFavori?: TypeDecor;
  gabarit?: string;
  butin: Lot | null;
  cache: Lot | null;
  rencontre?: Rencontre;
  piege?: Piege;
  /** Largeur et hauteur en cases. */
  l: number;
  h: number;
  /** Pour la première salle : par où le groupe arrive de l'extérieur. */
  entree?: { dir: Dir; pos: number };
  decors: Decor[];
  exploree: boolean;
  faite: boolean;
  ordre?: number;
  combat?: Combat;
  echellePv?: number;
  fouillee?: boolean;
  trouve?: string;
}

export interface Partie {
  v: 1;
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
  spawn(type: string, n: number): void;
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
  js: Partial<Record<Carac, Force>>;
  res: string[];
  vul: string[];
  imm: string[];
  allure: string;
  signe: string;
  mort: string;
  tour(T: CtxTour, m: Monstre): void;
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

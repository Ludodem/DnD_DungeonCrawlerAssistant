import { DEFS, THEMES, themeDe } from '../contenu';
import { ajouterMonstres, attaqueOpportunite, numeroDeCombat, caDe, estBeni, finirCombat, finirConcentration, gagner, infligerDegats, jouerTour, lancerCombat, modSauvegarde, texteLot, verifierFin, vivant } from './combat';
import { base, lancerDegats } from './echelle';
import { caseDePorte, composer, composerPatrouille, compositionBoss, DIRS, estEscalier, generer, nomSortie, SORTIES } from './generation';
import { estMobile, peutAller } from './decor';
import { etatsDans, phrasesDe } from './etats';
import { ordre, passerLaMain } from './ordre';
import { repartirTresors } from './tresor';
import { de } from './hasard';
import type { Don, Issue, Suite, Carac, Dir, EtatPj, Fait, FaitDegats, Ligne, Monstre, Partie, Perso, Porte, Reglages, Salle } from './types';
import { valeur } from './xp';

/* La partie et tout ce que la table peut y faire. Chaque action modifie la partie en place. */

export const NOMS_CARAC: Record<Carac, string> = { for: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', sag: 'Sagesse', cha: 'Charisme' };

/** `noms` : les personnages présents, dans l'ordre. Ceux qui manquent s'appellent « PJ 1 », « PJ 2 »… */
export function nouvellePartie(voulu: Reglages, noms: { nom: string; joueur?: string }[] = []): Partie {
  const reglages: Reglages = { ...voulu, theme: THEMES[voulu.theme] ? voulu.theme : 'saline' };
  const persos: Perso[] = Array.from({ length: reglages.n }, (_, i) => {
    const joueur = noms[i]?.joueur?.trim();
    return { id: `j${i}`, nom: noms[i]?.nom?.trim() || `PJ ${i + 1}`, ...(joueur ? { joueur } : {}) };
  });
  const p: Partie = { v: 2, reglages, salles: generer(reglages), ici: 0, depuis: null, or: 0, butin: [], clef: false, plan: false, connu: {}, gagne: false, annonce: '', ordre: 1, arbitre: false, persos, journal: [] };
  Object.assign(p.salles[0], { exploree: true, faite: true, ordre: 1 });
  repartirTresors(p);
  // On se bat dès l'entrée.
  if (THEMES[reglages.theme].chauffe) lancerCombat(p, p.salles[0], composer(p, p.salles[0]));
  return p;
}

export const salleIci = (p: Partie): Salle => p.salles[p.ici];
const monstre = (p: Partie, id: string): Monstre | undefined => salleIci(p).combat?.monstres.find((m) => m.id === id);

function entrer(p: Partie, s: Salle, depuis: Dir): void {
  p.ici = s.id;
  p.depuis = depuis;
  if (s.exploree) return;
  s.exploree = true;
  s.ordre = ++p.ordre;
  if (s.genre === 'combat') lancerCombat(p, s, composer(p, s));
  if (s.genre === 'boss') {
    lancerCombat(p, s, compositionBoss(p));
    rattraper(p, s);
  }
}
/**
 * Au cœur du donjon, d'anciens choix reviennent : un allié retire un ennemi de l'escorte, un renfort en ajoute un.
 */
function rattraper(p: Partie, s: Salle): void {
  const f = s.combat!;
  const escorte = `${p.reglages.theme}.essaim`;
  for (const e of p.echos ?? []) {
    if (e.ou !== 'coeur' || e.fait) continue;
    e.fait = true;
    const i = f.monstres.map((m) => m.type).lastIndexOf(escorte);
    // Ajouter à une liste en deux temps : sur l'état de l'interface, un tableau créé et rempli d'un seul geste se perd.
    s.echos ??= [];
    if (e.effet === 'renfort') {
      ajouterMonstres(p, s, e.chassis ? `${p.reglages.theme}.${e.chassis}` : escorte, 1, false);
      s.echos.push(`${e.t} Un ennemi de plus dans ce combat.`);
    } else if (e.effet === 'allie' && i >= 0) {
      f.monstres.splice(i, 1);
      s.echos.push(`${e.t} Un ennemi de moins dans ce combat.`);
    } else s.echos.push(e.t);
  }
}
function deverrouiller(p: Partie, s: Salle, dir: Dir): void {
  const porte = s.portes[dir]!;
  porte.verrou = false;
  p.salles[porte.vers].portes[DIRS[dir].o]!.verrou = false;
}

/* ---------- se déplacer ---------- */

/** Passe une porte. Renvoie « verrou » si elle est fermée et que le groupe n'a pas la clef. */
export function aller(p: Partie, dir: Dir): 'ok' | 'verrou' {
  const s = salleIci(p);
  const porte = s.portes[dir];
  if (!porte || cachee(porte)) return 'ok';
  if (porte.verrou) {
    if (!p.clef) return 'verrou';
    deverrouiller(p, s, dir);
    p.annonce = `${themeDe(p).clef.n} : elle ouvre la porte.`;
  }
  entrer(p, p.salles[porte.vers], DIRS[dir].o);
  return 'ok';
}
/** La table déclare la porte ouverte (crochetée, enfoncée, ou décision de l'arbitre). */
export function forcerPorte(p: Partie, dir: Dir): void {
  const s = salleIci(p);
  if (!s.portes[dir]) return;
  deverrouiller(p, s, dir);
  entrer(p, p.salles[s.portes[dir]!.vers], DIRS[dir].o);
}

/* ---------- combat ---------- */

export function roundSuivant(p: Partie): void {
  const f = salleIci(p).combat;
  if (!f) return;
  f.round++;
  ranger(salleIci(p));
  for (const m of f.monstres) {
    m.joue = 0;
    delete m.enCours;
    // On ne garde d'un round à l'autre que les signes annonciateurs.
    if (m.dernier) {
      m.dernier = m.dernier.filter((l) => l.k === 'sign');
      if (!m.dernier.length) m.dernier = null;
    }
  }
  f.jouesPj = {};
  passerLaMain(p, salleIci(p));
}

/** La table saisit l'initiative des personnages (tout ou partie) : le bandeau d'ordre de jeu s'allume. */
export function fixerInitiatives(p: Partie, valeurs: Record<string, number>, vingts: Record<string, boolean> = {}): void {
  const s = salleIci(p);
  const f = s.combat;
  if (!f || f.fini) return;
  const inits = (f.initsPj ??= {});
  const crits = (f.critsPj ??= {});
  for (const x of p.persos ?? []) {
    if (Number.isFinite(valeurs[x.id])) inits[x.id] = Math.round(valeurs[x.id]);
    // `vingts` : ceux qui ont fait 20 naturel. Faux les en retire (erreur de saisie).
    if (vingts[x.id]) crits[x.id] = true;
    else if (x.id in vingts) delete crits[x.id];
  }
  passerLaMain(p, s);
}

/**
 * La table donne la main à un combattant, quel que soit l'ordre proposé. Un personnage est aussi désigné pour
 * les statistiques ; s'il a déjà joué ce round, il est seulement désigné.
 */
export function prendreLaMain(p: Partie, cle: string): void {
  const s = salleIci(p);
  const f = s.combat;
  if (!f || f.fini) return;
  const liste = ordre(p, s);
  const vise = liste.find((c) => c.cle === cle);
  if (!vise) return;
  if (vise.genre === 'pj') p.choisi = vise.id;
  ranger(s);
  // Donner la main à quelqu'un d'autre valide le tour de l'ennemi qui l'avait.
  replier(s, vise.genre === 'monstre' ? vise.id : undefined);
  // Pour un adversaire qui joue deux fois, la main va à son premier tour encore à jouer.
  const libre = liste.find((c) => c.id === vise.id && !c.joue);
  if (libre) f.courant = libre.cle;
  passerLaMain(p, s);
}

/** Un personnage finit son tour. Un second appui le rend à nouveau « à jouer » (erreur de saisie). */
export function tourPj(p: Partie, id: string): void {
  const s = salleIci(p);
  const f = s.combat;
  if (!f || f.fini || !p.persos?.some((x) => x.id === id)) return;
  replier(s);
  ranger(s);
  const joues = (f.jouesPj ??= {});
  if (joues[id]) {
    // On lui rend son tour : il reprend la main.
    delete joues[id];
    f.courant = id;
  } else joues[id] = true;
  passerLaMain(p, s);
}

/** Un personnage dépense sa réaction, ou la table la lui rend. Elle revient seule au début de son tour. */
export function reactionPj(p: Partie, id: string): void {
  const f = salleIci(p).combat;
  if (!f || f.fini || !p.persos?.some((x) => x.id === id)) return;
  const reac = (f.reacPj ??= {});
  if (reac[id]) delete reac[id];
  else reac[id] = true;
}
export function tourMonstre(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  const s = salleIci(p);
  // Le tour des autres a fait son temps ; le sien s'affiche en grand et reste à valider.
  replier(s, m.id);
  ranger(s);
  jouerTour(p, s, m);
  m.refTour = p.seqCoup = (p.seqCoup ?? 0) + 1;
  m.enCours = true;
  // Il garde la main, même joué hors de l'ordre proposé, jusqu'à ce que la table valide son tour.
  if (s.combat) s.combat.courant = `${m.id}:${m.joue - 1}`;
  passerLaMain(p, s);
}
/** La table a réglé le tour de cet ennemi : il est joué pour de bon, son détail se replie et la main passe. */
export function validerTour(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  delete m.enCours;
  m.plie = true;
  passerLaMain(p, salleIci(p));
}
/**
 * Valide et replie le dernier tour de chaque ennemi, sauf celui qu'on nomme. Dès qu'un autre joue, ou qu'un
 * personnage agit, ces attaques sont du passé : le tour est joué, et son détail ne doit plus tenir de place.
 */
function replier(s: Salle, sauf?: string): void {
  for (const m of s.combat?.monstres ?? []) {
    m.plie = m.id !== sauf;
    if (m.id !== sauf) delete m.enCours;
  }
}
/** La table rouvre (ou referme) le détail du dernier tour d'un ennemi, pour le relire : cela ne change pas à qui est la main. */
export function plierTour(p: Partie, id: string, plie: boolean): void {
  const m = monstre(p, id);
  if (m) m.plie = plie;
}
/* ---------- le journal : qui a fait quoi, pour les statistiques ---------- */

function lieu(p: Partie): { salle: number; combat: number; round: number } {
  const s = salleIci(p);
  const f = s.combat && !s.combat.fini ? s.combat : null;
  return { salle: s.id, combat: f?.num ?? 0, round: f?.round ?? 0 };
}
const ecrire = (p: Partie, fait: Fait): void => {
  p.journal ??= [];
  p.journal.push(fait);
};

/** Désigne le personnage qui agit ou qui subit. Le désigner une seconde fois le lâche. */
export function designer(p: Partie, id: string): void {
  // Un autre personnage agit : les coups du précédent quittent les fiches.
  ranger(salleIci(p));
  p.choisi = p.choisi === id ? undefined : p.persos?.some((x) => x.id === id) ? id : undefined;
}

/** Vrai si de nouveaux dégâts peuvent se rattacher à l'attaque précédente : même personnage, même combat, même tour. */
export function attaqueEnCours(p: Partie): boolean {
  const d = p.derniereAttaque;
  const ici = lieu(p);
  return !!d && d.pj === p.choisi && d.combat === ici.combat && d.round === ici.round;
}

/**
 * La table inflige des dégâts à un monstre. `suite` : ils font partie de la même attaque que les précédents
 * (une zone qui touche plusieurs ennemis). `nom` : le nom de l'attaque, si la table veut le garder.
 */
export function degats(p: Partie, id: string, montant: number, type: string, opt: { suite?: boolean; nom?: string } = {}): void {
  const m = monstre(p, id);
  if (!m || !(montant > 0)) return;
  // Le lieu se lit avant le coup : s'il est fatal au dernier ennemi, le combat est déjà clos après.
  const ici = lieu(p);
  const suite = !!opt.suite && attaqueEnCours(p);
  const v = valeur(p, m);
  const avant = m.pv;
  const r = infligerDegats(p, salleIci(p), m, montant, type);
  // Le coup a sa propre ligne sous la saisie : le message ne garde que ce qu'elle ne dit pas (un signe, une mort, un sort rompu).
  if (m.msg === `${r.montant} dégâts encaissés.`) m.msg = '';
  // Un personnage frappe : les tours des ennemis sont derrière nous.
  replier(salleIci(p));
  const attaque = suite ? p.derniereAttaque!.id : (p.attaques = (p.attaques ?? 0) + 1);
  const nom = opt.nom?.trim() || undefined;
  p.derniereAttaque = { id: attaque, pj: p.choisi, combat: ici.combat, round: ici.round };
  const coup = (p.seqFait = (p.seqFait ?? 0) + 1);
  ecrire(p, { k: 'degats', id: coup, mid: m.id, retire: avant - m.pv, ...(r.tue ? { fatal: true } : {}), ...ici, pj: p.choisi, attaque, ...(nom ? { nom } : {}), cible: m.label, type, saisi: montant, montant: r.montant, ...(r.effet ? { effet: r.effet } : {}) });
  m.frais ??= [];
  m.frais.push(coup);
  // Son type de dégâts lui sera proposé d'office au prochain coup.
  const auteur = type ? p.persos?.find((x) => x.id === p.choisi) : undefined;
  if (auteur) auteur.type = type;
  if (r.tue) ecrire(p, { k: 'tue', ...ici, pj: p.choisi, cible: m.label, nom: DEFS[m.type].nom, cr: v.cr, xp: v.xp });
  passerLaMain(p, salleIci(p));
}

/* ---------- les coups portés à un ennemi : les revoir, les effacer, les réattribuer ---------- */

/** Le tour du personnage qui frappait est fini : ses coups quittent la fiche des ennemis, et leur dernier message avec. */
function ranger(s: Salle): void {
  for (const m of s.combat?.monstres ?? []) {
    delete m.frais;
    if (!m.mort) m.msg = '';
  }
}
/**
 * Les coups portés à cet ennemi pendant le round en cours. `frais` : ceux du personnage en train d'agir, affichés
 * sous la saisie. `ranges` : ceux des tours précédents du round, qu'on peut encore rouvrir pour les corriger.
 */
export function coupsDuRound(p: Partie, m: Monstre): { frais: FaitDegats[]; ranges: FaitDegats[] } {
  const f = salleIci(p).combat;
  const tous = f ? (p.journal ?? []).filter((x): x is FaitDegats => x.k === 'degats' && x.id !== undefined && x.mid === m.id && x.combat === f.num && x.round === f.round) : [];
  const frais = new Set(m.frais ?? []);
  return { frais: tous.filter((x) => frais.has(x.id!)), ranges: tous.filter((x) => !frais.has(x.id!)) };
}
/** Celui qui a achevé ce pion, d'après le journal : le fait « tué » qui va avec un coup fatal. */
function mortDe(p: Partie, coup: FaitDegats): number {
  const journal = p.journal ?? [];
  for (let i = journal.length - 1; i >= 0; i--) {
    const x = journal[i];
    if (x.k === 'tue' && x.combat === coup.combat && x.salle === coup.salle && x.cible === coup.cible) return i;
  }
  return -1;
}
/**
 * Efface un coup saisi par erreur : l'ennemi récupère les PV que ce coup lui avait ôtés, et se relève si c'était
 * le coup fatal. Ce que sa chute a pu déclencher entre-temps (un sort rompu, des renforts) n'est pas défait :
 * pour une erreur toute fraîche, « Annuler » reste le plus sûr. Sans effet une fois le combat clos.
 */
export function retirerCoup(p: Partie, id: number): void {
  const journal = p.journal ?? [];
  const i = journal.findIndex((x) => x.k === 'degats' && x.id === id);
  const f = salleIci(p).combat;
  if (i < 0 || !f || f.fini) return;
  const coup = journal[i] as FaitDegats;
  const m = f.num === coup.combat ? f.monstres.find((x) => x.id === coup.mid) : undefined;
  if (!m) return;
  if (coup.fatal) {
    const t = mortDe(p, coup);
    if (t >= 0) journal.splice(t, 1);
    delete m.mort;
  }
  m.pv = Math.min(m.pvMax, m.pv + (coup.retire ?? 0));
  m.msg = 'Coup effacé.';
  if (m.frais) m.frais = m.frais.filter((x) => x !== id);
  journal.splice(journal.findIndex((x) => x.k === 'degats' && x.id === id), 1);
}
/** Le coup n'était pas de lui : toute l'attaque (une zone sur plusieurs ennemis compte pour une) passe à un autre personnage, ou à personne. */
export function attribuerCoup(p: Partie, id: number, pj?: string): void {
  const coup = (p.journal ?? []).find((x): x is FaitDegats => x.k === 'degats' && x.id === id);
  if (!coup || (pj && !p.persos?.some((x) => x.id === pj))) return;
  for (const x of p.journal ?? []) {
    if (x.k !== 'degats' || x.attaque !== coup.attaque || x.combat !== coup.combat || x.salle !== coup.salle) continue;
    if (pj) x.pj = pj;
    else delete x.pj;
    const t = x.fatal ? mortDe(p, x) : -1;
    const mort = t >= 0 ? p.journal![t] : undefined;
    if (mort && mort.k === 'tue') {
      if (pj) mort.pj = pj;
      else delete mort.pj;
    }
  }
}

/** Le personnage désigné subit des dégâts saisis à la main (piège, zone dangereuse, correction). */
export function pjSubit(p: Partie, montant: number, source?: string): void {
  if (p.choisi && montant > 0) ecrire(p, { k: 'subi', ...lieu(p), pj: p.choisi, montant, ...(source ? { source } : {}) });
}
/** Le personnage désigné rend des PV à quelqu'un. */
export function pjSoigne(p: Partie, montant: number): void {
  if (p.choisi && montant > 0) ecrire(p, { k: 'soin', ...lieu(p), pj: p.choisi, montant });
}
/** Le personnage désigné tombe à 0 PV. */
export function pjTombe(p: Partie): void {
  if (p.choisi) ecrire(p, { k: 'ko', ...lieu(p), pj: p.choisi });
}

/** Ce qu'une ligne d'attaque de monstre inflige : touché puis critique ; pour une sauvegarde, échec puis réussite. */
function crans(l: Ligne): number[] {
  if (l.k === 'atk') return [l.degats + (l.plus?.degats ?? 0), l.critique + (l.plus?.critique ?? 0)];
  if (l.k === 'save') return l.degats ? (l.moitie ? [l.degats, Math.floor(l.degats / 2)] : [l.degats]) : [0];
  return [];
}
/**
 * À quelle attaque se rattache une note « touché ». Chaque tour et chaque réaction porte un numéro unique dans la
 * partie : le nom du pion et le numéro de son tour ne suffisent pas, ils reviennent d'un combat à l'autre (et une
 * réaction peut revenir deux fois entre deux de ses tours).
 */
const refLigne = (m: Monstre, reaction: boolean, i: number): string => {
  const n = reaction ? m.refReac : m.refTour;
  // Sans numéro : un tour joué avant que ce numéro n'existe, dans une partie déjà commencée.
  return n ? `c${n}:${i}` : `${m.id}:${reaction ? 'r' : 't'}${m.tour}:${i}`;
};

/** Ce que le journal a retenu pour ce personnage sur cette ligne : 0 (rien), 1 ou 2, et le montant. */
export function toucheNotee(p: Partie, m: Monstre, reaction: boolean, i: number, pj: string): { cran: 0 | 1 | 2; montant: number; ajuste?: boolean } {
  const ref = refLigne(m, reaction, i);
  const fait = p.journal?.find((x) => x.k === 'subi' && x.ref === ref && x.pj === pj);
  return fait && fait.k === 'subi' ? { cran: fait.cran ?? 1, montant: fait.montant, ...(fait.ajuste ? { ajuste: true } : {}) } : { cran: 0, montant: 0 };
}

/**
 * Un personnage est touché par une ligne du tour (ou de la réaction) d'un monstre. Chaque appui passe au cran
 * suivant : touché, puis coup critique (ou réussite à moitié), puis plus rien.
 */
export function pjTouche(p: Partie, id: string, reaction: boolean, i: number, pj: string): void {
  const m = monstre(p, id);
  const l = m && (reaction ? m.reac : m.dernier)?.[i];
  if (!m || !l || !p.persos?.some((x) => x.id === pj)) return;
  const paliers = crans(l);
  if (!paliers.length) return;
  const ref = refLigne(m, reaction, i);
  p.journal ??= [];
  const journal = p.journal;
  const k = journal.findIndex((x) => x.k === 'subi' && x.ref === ref && x.pj === pj);
  const avant = k < 0 ? 0 : ((journal[k] as Extract<Fait, { k: 'subi' }>).cran ?? 1);
  if (k >= 0) journal.splice(k, 1);
  // L'ordre des appuis : touché, puis critique. Sur un 20 naturel, le critique vient d'abord.
  const suite = (l.k === 'atk' && l.d1 === 20 ? [2, 1] : [1, 2]).filter((c) => c <= paliers.length);
  const cran = suite[avant ? suite.indexOf(avant) + 1 : 0] ?? paliers.length + 1;
  const note = cran <= paliers.length;
  if (note) ecrire(p, { k: 'subi', ...lieu(p), pj, montant: paliers[cran - 1], source: m.label, ref, cran: cran as 1 | 2 });
  // Les états que cette attaque impose suivent la saisie : posés quand elle porte, retirés si on corrige.
  const etats = (p.etats ??= {});
  etats[pj] = (etats[pj] ?? []).filter((e) => e.ref !== ref);
  const porte = note && (l.k === 'atk' || cran === 1);
  const texte = l.k === 'atk' ? l.note : l.k === 'save' ? l.echec : '';
  if (porte) for (const nom of etatsDans(texte)) poserEtat(p, pj, nom, { detail: phrasesDe(texte, nom), source: m.label, ref });
}

/** La table corrige les dégâts qu'un personnage a vraiment pris sur cette ligne (résistance, parade, réduction). */
export function pjAjuste(p: Partie, id: string, reaction: boolean, i: number, pj: string, montant: number): void {
  const m = monstre(p, id);
  if (!m || !(montant >= 0)) return;
  const ref = refLigne(m, reaction, i);
  const fait = p.journal?.find((x) => x.k === 'subi' && x.ref === ref && x.pj === pj);
  if (fait?.k === 'subi') Object.assign(fait, { montant: Math.round(montant), ajuste: true });
}

/* ---------- les états des personnages ---------- */

function poserEtat(p: Partie, pj: string, nom: string, plus: Partial<EtatPj> = {}): void {
  const etats = (p.etats ??= {});
  etats[pj] ??= [];
  etats[pj].push({ id: (p.seqEtat = (p.seqEtat ?? 0) + 1), nom, ...plus });
}
/** La table pose un état à la main sur un personnage. */
export function ajouterEtat(p: Partie, pj: string, nom: string): void {
  const propre = nom.trim().slice(0, 40);
  if (propre && p.persos?.some((x) => x.id === pj)) poserEtat(p, pj, propre);
}
/** L'état a pris fin : la table le retire. */
export function retirerEtat(p: Partie, pj: string, id: number): void {
  if (p.etats?.[pj]) p.etats[pj] = p.etats[pj].filter((e) => e.id !== id);
}
export function soin(p: Partie, id: string, montant: number): void {
  const m = monstre(p, id);
  if (!m || !(montant > 0)) return;
  m.pv = Math.min(m.pvMax, m.pv + montant);
  m.msg = `Récupère ${montant} PV.`;
}
export function touche(p: Partie, id: string, total: number): void {
  const m = monstre(p, id);
  if (!m) return;
  const def = DEFS[m.type];
  const ca = caDe(p, m);
  const mem = (m.mem ??= {});
  if (total < ca) m.msg = `Un ${total} ne le touche pas.`;
  else if (def.bouclier && !m.reaction && !mem.bouclierActif && (mem.bouclier ?? 0) < def.bouclier && total < ca + 5) {
    // Réaction : le Bouclier dévie cette attaque et tient jusqu'à son prochain tour.
    mem.bouclier = (mem.bouclier ?? 0) + 1;
    mem.bouclierActif = 1;
    m.reaction = true;
    m.msg = `Il lève la main : Bouclier ! Sa CA passe à ${ca + 5} jusqu'à son prochain tour, et ce ${total} ne le touche plus.`;
  } else m.msg = `Un ${total} le touche, il ne peut rien y faire.`;
}

/** Un PJ sort de son allonge sans se désengager : il frappe, s'il a encore sa réaction et de quoi frapper au corps à corps. */
export function opportunite(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m || !vivant(m)) return;
  if (m.reaction) {
    m.msg = 'Il a déjà utilisé sa réaction ce round.';
    return;
  }
  const lignes = attaqueOpportunite(p, salleIci(p), m);
  if (!lignes) return;
  m.reaction = true;
  // Sa réaction doit se voir.
  m.plie = false;
  m.reac = lignes;
  m.refReac = p.seqCoup = (p.seqCoup ?? 0) + 1;
  m.msg = '';
}

/** La table note qu'il a dépensé (ou retrouvé) sa réaction : une réaction décrite dans ses traits, ou une erreur à corriger. */
export function basculerReaction(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  m.reaction = !m.reaction;
  if (!m.reaction) delete m.reac;
}
export function jetSauvegarde(p: Partie, id: string, carac: Carac): void {
  const m = monstre(p, id);
  if (!m) return;
  const r = de(20);
  const beni = estBeni(salleIci(p), m) ? de(4) : 0;
  m.msg = `Sauvegarde de ${NOMS_CARAC[carac]} : ${r + modSauvegarde(p, m, carac) + beni}${r === 20 ? ' (20 naturel)' : r === 1 ? ' (1 naturel)' : ''}${beni ? `, Bénédiction comprise` : ''}.`;
}
/** La table constate que le sort a pris fin (cible libérée, effet dissipé…). */
export function finConcentration(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  const sort = finirConcentration(salleIci(p), m);
  if (sort) m.msg = `${sort} prend fin.`;
}
export function horsCombat(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  const ici = lieu(p);
  const v = valeur(p, m);
  if (!m.mort) ecrire(p, { k: 'tue', ...ici, pj: p.choisi, cible: m.label, nom: DEFS[m.type].nom, cr: v.cr, xp: v.xp });
  m.pv = 0;
  m.mort = true;
  finirConcentration(salleIci(p), m);
  m.msg = 'Mis hors de combat par la table.';
  verifierFin(p, salleIci(p));
  passerLaMain(p, salleIci(p));
}
export function retirer(p: Partie, id: string): void {
  const m = monstre(p, id);
  if (!m) return;
  m.parti = true;
  finirConcentration(salleIci(p), m);
  m.msg = 'Retiré du combat.';
  verifierFin(p, salleIci(p));
  passerLaMain(p, salleIci(p));
}
export function clore(p: Partie): void {
  const s = salleIci(p);
  if (!s.combat || s.combat.fini) return;
  for (const m of s.combat.monstres) if (vivant(m)) m.parti = true;
  finirCombat(p, s, true);
}
/** Le combat est fini : la table range sa carte, ou la rouvre pour revoir ce qui s'est passé. */
export function rangerCombat(p: Partie): void {
  const f = salleIci(p).combat;
  if (f?.fini) f.range = !f.range;
}
export function ajouter(p: Partie, type: string): void {
  const s = salleIci(p);
  if (s.combat && DEFS[type]) ajouterMonstres(p, s, type, 1, false);
}
export function noter(p: Partie, id: string, note: string): void {
  const m = monstre(p, id);
  if (m) m.note = note;
}

/* ---------- pièges ---------- */

export const ddPerception = (p: Partie): number => 12 + Math.floor(p.reglages.niveau / 3);

function declencher(p: Partie, s: Salle): void {
  const B = base(p.reglages.niveau);
  Object.assign(s.piege!, { etape: 'declenche', degats: lancerDegats(B.degats * themeDe(p).pieges[s.piege!.id].mult).total, dd: B.dd });
}
export function piegePerception(p: Partie, valeur: number): void {
  const s = salleIci(p);
  if (!s.piege || !(valeur > 0)) return;
  if (valeur >= ddPerception(p)) s.piege.etape = 'vu';
  else declencher(p, s);
}
export function piegeRate(p: Partie): void {
  const s = salleIci(p);
  if (s.piege) declencher(p, s);
}
/** Le piège est derrière le groupe : contourné, neutralisé, subi ou ignoré. */
export function piegeRegle(p: Partie, annonce = ''): void {
  const s = salleIci(p);
  if (!s.piege) return;
  s.piege.etape = 'fini';
  s.faite = true;
  p.annonce = annonce;
}

/* ---------- les corps ---------- */

/** Le groupe fouille le corps qui gît dans cette salle : il prend ce qu'il porte, et s'en souviendra à la sortie. */
export function fouillerCorps(p: Partie): void {
  const s = salleIci(p);
  const C = s.corps && themeDe(p).corps?.[s.corps.i];
  if (!C || s.corps!.fouille) return;
  s.corps!.fouille = true;
  p.or += s.corps!.or;
  for (const o of C.objets ?? []) p.butin.push({ ...o, salle: s.nom });
  if (C.dehors) {
    p.echos ??= [];
    p.echos.push({ ou: 'sortie', t: C.dehors });
  }
}

/* ---------- le rite du donjon ---------- */

/** Les parties réunies et celles qui existent, par leur rang dans `rite.pieces`. */
export function piecesDuRite(p: Partie): { prises: number[]; total: number } {
  const salles = p.salles.filter((s) => s.piece);
  return { prises: salles.filter((s) => s.piece!.prise).map((s) => s.piece!.i), total: salles.length };
}
/** Y a-t-il encore des ennemis debout dans cette salle ? */
const combatEnCours = (s: Salle): boolean => Boolean(s.combat && !s.combat.range && s.combat.monstres.some((m) => m.pv > 0));
/** La partie de cette salle peut-elle être prise ? Pas tant qu'un ennemi la garde. */
export const piecePrenable = (s: Salle): boolean => Boolean(s.piece && !s.piece.prise && !s.piece.perdue && !combatEnCours(s));
/** Le groupe prend la partie qui pousse dans cette salle. */
export function prendrePiece(p: Partie): void {
  const s = salleIci(p);
  if (!piecePrenable(s)) return;
  s.piece!.prise = true;
}
/** La table tente de comprendre ce qui fait pousser la partie de cette salle. Compris une fois, c'est compris partout. */
export function etudierPiece(p: Partie, reussi: boolean): void {
  const s = salleIci(p);
  if (!s.piece || s.piece.lien) return;
  s.piece.lien = reussi ? 'dit' : 'rate';
}
export const lienCompris = (p: Partie): boolean => p.salles.some((s) => s.piece?.lien === 'dit');

/**
 * L'issue du rite : selon la part des parties réunies, relevée d'un cran si la table donne deux fois ou plus.
 * Sans aucune partie, ou sans aucun don, rien ne s'éveille.
 */
export function issueDuRite(p: Partie, dons: Don[]): Issue {
  const { prises, total } = piecesDuRite(p);
  if (!prises.length || !dons.length) return 'echec';
  const rangs: Issue[] = ['fragile', 'diminue', 'entier'];
  const base = prises.length === total ? 2 : prises.length * 2 >= total ? 1 : 0;
  return rangs[Math.min(2, base + (dons.length >= 2 ? 1 : 0))];
}
/** Le rite peut-il être accompli ici ? Au cœur du donjon, une fois, et pas en plein combat. */
export const riteOuvert = (p: Partie): boolean => {
  const s = salleIci(p);
  return Boolean(themeDe(p).rite && s.genre === 'boss' && !p.rite && !combatEnCours(s));
};
/** La table accomplit le rite : elle dépose ce qu'elle a réuni et donne ce qu'elle a choisi. `qui` : celui qui prête serment. */
export function accomplirRite(p: Partie, dons: Don[], qui?: string): void {
  const R = themeDe(p).rite;
  if (!R || !riteOuvert(p)) return;
  const issue = issueDuRite(p, dons);
  const nom = qui?.trim() || "l'un de vous";
  const offrandes = dons.map((d) => R.dons[d].t.replace('{qui}', nom));
  let texte: string;
  if (!piecesDuRite(p).prises.length) texte = R.rien;
  else if (!dons.length) texte = R.sansDon;
  else texte = [R.corps[issue as Exclude<Issue, 'echec'>], ...offrandes, R.suite[issue as Exclude<Issue, 'echec'>]].join(' ');
  if (issue !== 'echec' && dons.includes('butin')) {
    // Tout ce qui a été trouvé ici retourne au lieu, sauf la clef.
    p.or = 0;
    p.butin = p.butin.filter((o) => o.n === themeDe(p).clef.n);
  }
  p.rite = { dons: [...dons], qui: dons.includes('serment') ? nom : undefined, issue, texte };
}

/* ---------- scènes des salles calmes ---------- */

const arrondi = (x: number): number => Math.max(5, Math.round(x / 5) * 5);
/** Applique les suites d'un sujet ou d'un choix, et renvoie l'or gagné sur-le-champ. */
function suivre(p: Partie, s: Salle, suites: Suite[] = []): number {
  const theme = themeDe(p);
  const sc = s.scene!;
  let gain = 0;
  for (const x of suites) {
    if (x.quoi === 'or') gain += arrondi(x.k * sc.or);
    else if (x.quoi === 'plan') {
      const e = s.etage ?? 0;
      p.etagesConnus = [...new Set([...(p.etagesConnus ?? []), e, e + 1])];
    } else if (x.quoi === 'savoir') {
      const cle = x.cle ?? sc.savoir?.cle;
      const degats = x.degats ?? sc.savoir?.degats;
      if (cle && degats) (p.connu[`${theme.id}.${cle}`] ??= {})[degats] = 'vul';
    } else if (x.quoi === 'clef') {
      if (!p.clef) p.butin.push({ ...theme.clef, salle: s.nom });
      p.clef = true;
    } else if (x.quoi === 'alerte') p.risqueRepos = Math.min(6, risqueDuRepos(p) + 1);
    else if (x.quoi === 'paix') p.patrouilles = MAX_PATROUILLES;
    else if (x.quoi === 'perte') {
      // Une de celles qui restent : d'abord dans une salle que le groupe n'a pas vue et que rien ne garde, la plus proche de l'entrée.
      const rang = (t: Salle) => (t.special ? 2 : 0) + (t.exploree ? 1 : 0);
      const cible = p.salles.filter((t) => t.piece && !t.piece.prise && !t.piece.perdue && t.id !== s.id).sort((a, b) => rang(a) - rang(b) || a.profondeur - b.profondeur)[0];
      if (cible) cible.piece!.perdue = true;
    }
    else if (x.quoi === 'echo') {
      p.echos ??= [];
      p.echos.push({ ou: x.ou, chassis: x.chassis, t: x.t.replace('{or}', String(arrondi((x.or ?? 0) * sc.or))), effet: x.effet, or: x.or ? arrondi(x.or * sc.or) : undefined });
    }
  }
  p.or += gain;
  return gain;
}
/** Ce qu'une suite a appris au groupe, dit en clair : le texte de la scène reste une histoire. */
function acquis(p: Partie, s: Salle, suites: Suite[] = []): string {
  const theme = themeDe(p);
  const out: string[] = [];
  for (const x of suites) {
    if (x.quoi === 'plan') out.push('Le tracé de ce niveau et du suivant apparaît sur la carte.');
    if (x.quoi === 'clef') out.push(`Vous avez : ${theme.clef.n.toLowerCase()}.`);
    if (x.quoi === 'savoir') {
      const cle = x.cle ?? s.scene!.savoir?.cle;
      const degats = x.degats ?? s.scene!.savoir?.degats;
      if (cle && degats) out.push(`${DEFS[`${theme.id}.${cle}`]?.nom ?? 'Cette créature'} : point faible, ${degats}.`);
    }
  }
  return out.join(' ');
}
/** La table creuse un sujet de la scène. Pour un sujet à test, `reussi` dit ce que le jet a donné. */
export function sujetScene(p: Partie, i: number, reussi = true): void {
  const s = salleIci(p);
  const sc = s.scene;
  const sujet = sc && themeDe(p).scenes[sc.id]?.sujets[i];
  if (!sc || !sujet || sc.etape !== 'debut' || sc.vus[i]) return;
  sc.vus[i] = sujet.test && !reussi ? 'rate' : 'dit';
  if (sc.vus[i] === 'dit') suivre(p, s, sujet.suites);
}
/** Ce qu'un sujet déjà creusé a appris, en plus de sa réponse. */
export function acquisDuSujet(p: Partie, s: Salle, i: number): string {
  const sujet = s.scene && themeDe(p).scenes[s.scene.id]?.sujets[i];
  return sujet && s.scene!.vus[i] === 'dit' ? acquis(p, s, sujet.suites) : '';
}
/** La table décide. `i` est le rang du choix ; -1 : elle passe son chemin sans rien décider. */
export function choisirScene(p: Partie, i: number): void {
  const s = salleIci(p);
  const sc = s.scene;
  if (!sc || sc.etape !== 'debut') return;
  // Une chose à étudier n'a rien à décider.
  if (!themeDe(p).scenes[sc.id]?.choix.length) return;
  const choix = themeDe(p).scenes[sc.id]?.choix[i];
  if (choix && choix.apres !== undefined && sc.vus[choix.apres] !== 'dit') return;
  sc.etape = 'fini';
  sc.choix = i;
  s.faite = true;
  if (!choix) {
    sc.issue = 'Vous laissez les choses comme elles sont, et vous passez votre chemin.';
    return;
  }
  const gain = suivre(p, s, choix.suites);
  sc.issue = [choix.issue.replace('{or}', String(gain)), acquis(p, s, choix.suites)].filter(Boolean).join(' ');
}

/* ---------- curiosités des salles calmes ---------- */

/**
 * La table a tenté le test d'une curiosité. Réussi, elle rapporte : le tracé du niveau et du suivant, un point
 * faible, ou une réserve d'or. Raté, il n'y a rien à en tirer : on ne recommence pas.
 */
export function curiosite(p: Partie, reussi: boolean): void {
  const s = salleIci(p);
  const c = s.curiosite;
  if (!c || c.etape !== 'debut') return;
  const theme = themeDe(p);
  c.etape = 'fini';
  s.faite = true;
  if (!reussi) {
    c.issue = "Vous n'en tirez rien de plus.";
    return;
  }
  const C = theme.curiosites[c.effet];
  if (c.effet === 'plan') {
    const e = s.etage ?? 0;
    p.etagesConnus = [...new Set([...(p.etagesConnus ?? []), e, e + 1])];
    c.issue = `${C.reussite} Le tracé de ce niveau et du suivant apparaît sur la carte, avec ce qui attend dans chaque salle.`;
  } else if (c.effet === 'savoir' && c.cle && c.degats) {
    const type = `${theme.id}.${c.cle}`;
    (p.connu[type] ??= {})[c.degats] = 'vul';
    c.issue = `${C.reussite} ${DEFS[type]?.nom ?? 'Cette créature'} : point faible, ${c.degats}.`;
  } else if (c.effet === 'reserve') {
    p.or += c.or ?? 0;
    c.issue = `${C.reussite} Vous y trouvez ${c.or ?? 0} po.`;
  } else c.issue = C.reussite;
}
/** Le groupe sait-il ce qu'il y a dans cette salle sans y être entré ? Par le plan du donjon, ou par celui de son niveau. */
export const salleDevinee = (p: Partie, s: Salle): boolean => (p.plan || (p.etagesConnus ?? []).includes(s.etage ?? 0)) && !Object.values(s.portes).every(cachee);

/* ---------- passages dérobés ---------- */

/** Un passage dérobé que la table n'a pas encore trouvé : il n'apparaît ni dans les sorties, ni sur le plan, ni sur la carte. */
export const cachee = (porte: Porte | undefined): boolean => !!porte?.secret && !porte.trouvee;
/** Les passages dérobés de cette salle qui restent à trouver. */
export const passagesCaches = (s: Salle): Dir[] => SORTIES.filter((k) => cachee(s.portes[k]));
/** La table trouve un passage dérobé (fouille réussie, ou décision de l'arbitre) : il devient une sortie comme une autre. */
export function revelerPassage(p: Partie, dir: Dir): void {
  const s = salleIci(p);
  const porte = s.portes[dir];
  if (!porte?.secret) return;
  porte.trouvee = true;
  const retour = p.salles[porte.vers].portes[DIRS[dir].o];
  if (retour) retour.trouvee = true;
}

/* ---------- rencontres ---------- */

export const peage = (p: Partie, s: Salle): number => 25 * p.reglages.niveau * (s.rencontre?.double ? 2 : 1);

export type OptionRencontre = 'reussi' | 'rate' | 'intimide' | 'cadeau' | 'payer' | 'attaquer' | 'laisser';

export function rencontre(p: Partie, option: OptionRencontre): void {
  const s = salleIci(p);
  const r = s.rencontre;
  if (!r || r.etape !== 'debut') return;
  const L = p.reglages.niveau;
  const theme = themeDe(p);
  const finir = (issue: string) => {
    r.etape = 'fini';
    r.issue = issue;
    s.faite = true;
  };
  const apprendre = (indice: { chassis: string; degats: string }) => {
    (p.connu[`${theme.id}.${indice.chassis}`] ??= {})[indice.degats] = 'vul';
  };
  if (r.id === 'rescape') {
    const T = theme.rescape;
    /** Ce que la rencontre laisse derrière elle, pour la sortie. */
    const dehors = (issue: 'gagne' | 'plie' | 'laisse' | 'rate') => {
      const t = T.dehors?.[issue];
      if (!t) return;
      p.echos ??= [];
      p.echos.push({ ou: 'sortie', t });
    };
    if (option === 'reussi' || option === 'cadeau') {
      p.clef = true;
      p.plan = true;
      apprendre(T.indice);
      p.butin.push({ ...theme.clef, salle: s.nom });
      finir(T.gagne);
      dehors('gagne');
    } else if (option === 'intimide') {
      p.clef = true;
      p.butin.push({ ...theme.clef, salle: s.nom });
      finir(T.plie);
      dehors('plie');
    } else if (option === 'rate') {
      const B = base(L);
      finir(`${T.rate} Attaque à ${de(20) + B.atk} contre le PJ le plus proche : ${lancerDegats(B.degats).total} dégâts ${T.rateType} si elle touche. ${T.fuite}`);
      dehors('rate');
    } else {
      finir(T.laisse);
      dehors('laisse');
    }
    return;
  }
  const T = theme.gardien;
  if (option === 'payer' || option === 'reussi') {
    if (option === 'payer') p.or = Math.max(0, p.or - peage(p, s));
    apprendre(T.indice);
    finir(T.sansFaveur ? `${T.accepte} ${T.gagne}` : `${T.accepte} Chaque PJ gagne ${2 * L} PV temporaires. ${T.gagne}`);
  } else if (option === 'rate') {
    r.double = true;
    r.tente = true;
    r.note = T.triche;
  } else if (option === 'attaquer') {
    r.etape = 'combat';
    s.butin = { or: 50 * L, objets: [] };
    lancerCombat(p, s, [{ type: `${theme.id}.gardien`, n: 1 }]);
  } else finir(T.laisse);
}

/* ---------- fouille et butin ---------- */

/**
 * Un PJ fouille la salle : dix minutes de bruit. Sur un 1 au d6, une patrouille arrive (deux au plus
 * par donjon). `d6` ne se précise que dans les tests.
 */
/** `critique` : 20 naturel au jet de fouille. On trouve alors forcément quelque chose, même là où rien n'était caché. */
export function fouiller(p: Partie, valeur: number, d6 = de(6), critique = false): void {
  const s = salleIci(p);
  if (!(valeur > 0 || critique) || s.fouillee) return;
  s.fouillee = true;
  s.trouve = '';
  // Un passage dérobé se trouve comme une cache ; un 20 naturel le trouve à coup sûr.
  const passages = passagesCaches(s).filter((k) => critique || valeur >= (s.portes[k]!.dd ?? 0));
  for (const k of passages) revelerPassage(p, k);
  if (passages.length) s.passages = passages;
  if (s.cache && !s.cache.pris && (critique || valeur >= (s.cache.dd ?? 0))) reveler(p, s);
  else if (critique && !passages.length) {
    // Rien n'était caché ici : quelques pièces oubliées. De l'or seulement, les objets magiques ont leur budget.
    s.cache = { or: 5 * p.reglages.niveau + de(10), dd: 0 };
    reveler(p, s);
  }
  if (d6 === 1 && (p.patrouilles ?? 0) < MAX_PATROUILLES) patrouille(p, s);
}
/** L'arbitre décide que le groupe trouve ce qui restait caché. */
export function fouillerTout(p: Partie): void {
  const s = salleIci(p);
  s.fouillee = true;
  const restants = passagesCaches(s);
  for (const k of restants) revelerPassage(p, k);
  if (restants.length) s.passages = [...(s.passages ?? []), ...restants];
  if (s.cache && !s.cache.pris) reveler(p, s);
}
function reveler(p: Partie, s: Salle): void {
  gagner(p, s, s.cache!);
  s.trouve = texteLot(s.cache!);
}

export const MAX_PATROUILLES = 2;

/** Le risque qu'une patrouille interrompe un repos court : tant de chances sur six (2 par défaut, réglable par la table). */
export const risqueDuRepos = (p: Partie): number => p.risqueRepos ?? 2;
export function reglerRisqueDuRepos(p: Partie, surSix: number): void {
  p.risqueRepos = Math.max(0, Math.min(6, Math.round(surSix)));
}

/** La table déplace un meuble : son coin haut gauche va en (x, y), s'il est mobile et que la place est libre. */
export function deplacerDecor(p: Partie, i: number, x: number, y: number): void {
  const s = salleIci(p);
  const d = s.decors[i];
  if (d && estMobile(s, d) && peutAller(s, d, x, y)) Object.assign(d, { x, y });
}

/**
 * Une heure de repos court. Deux fois sur six, une patrouille l'interrompt (tant qu'il en reste dans le
 * donjon) : le repos est perdu. `guet` : la Perception passive de celui qui monte la garde ; sans guetteur, ou
 * s'il n'entend rien, le groupe est surpris. Dans un abri, rien ne l'interrompt.
 */
export function repos(p: Partie, guet?: number, d6 = de(6)): void {
  const s = salleIci(p);
  if (p.sorti || (s.combat && !s.combat.fini)) return;
  if (!s.abri && d6 <= risqueDuRepos(p) && (p.patrouilles ?? 0) < MAX_PATROUILLES) {
    patrouille(p, s);
    const surprise = !(guet != null && guet >= ddPerception(p));
    s.combat!.surprise = surprise;
    p.annonce = `${p.annonce.replace('Le bruit de la fouille a attiré une patrouille.', 'Une patrouille interrompt votre repos : il est perdu.')} ${
      surprise ? "Personne ne l'a entendue venir : vous êtes surpris, lancez l'initiative avec un désavantage." : "Le guetteur l'a entendue à temps : pas de surprise."
    }`;
    return;
  }
  p.repos = (p.repos ?? 0) + 1;
  p.annonce = 'Une heure passe sans alerte. Repos court accompli : dépensez vos dés de vie, récupérez ce qui revient après un repos court.';
}
/** La porte ou l'escalier par où une patrouille arrive : de préférence depuis une salle que le groupe n'a pas encore vue. */
function porteDePatrouille(p: Partie, s: Salle): Dir | null {
  const dirs = SORTIES.filter((k) => s.portes[k] && !cachee(s.portes[k]));
  const ouvertes = dirs.filter((k) => !s.portes[k]!.verrou);
  const inconnues = ouvertes.filter((k) => !p.salles[s.portes[k]!.vers].exploree);
  const choix = inconnues.length ? inconnues : ouvertes.length ? ouvertes : dirs;
  return choix.length ? choix[de(choix.length) - 1] : null;
}
function patrouille(p: Partie, s: Salle): void {
  p.patrouilles = (p.patrouilles ?? 0) + 1;
  // Une patrouille reste légère : elle ne reprend pas l'échelle de PV du combat de la salle.
  s.echellePv = 1;
  const parts = composerPatrouille(p);
  const dir = porteDePatrouille(p, s);
  const arrivee = dir ? { par: caseDePorte(s, dir, s.portes[dir]!.pos), msg: `Entre par ${nomSortie(dir)}.` } : undefined;
  if (s.combat) {
    // Un nouveau combat dans la même salle : on repart du round 1, le plan montre où ils se placent.
    s.combat.fini = false;
    s.combat.round = 1;
    s.combat.num = numeroDeCombat(p);
    // Nouveau combat : les personnages relancent l'initiative.
    for (const k of ['initsPj', 'critsPj', 'jouesPj', 'reacPj', 'actif', 'courant', 'range', 'surprise'] as const) delete s.combat[k];
  } else s.combat = { num: numeroDeCombat(p), round: 1, monstres: [], inits: {}, lettres: {}, comptes: {}, seq: 0, fini: false };
  for (const part of parts) ajouterMonstres(p, s, part.type, part.n, false, arrivee);
  p.annonce = dir
    ? `Le bruit de la fouille a attiré une patrouille. Elle entre par ${nomSortie(dir)} : placez ses pions devant ${estEscalier(dir) ? 'cet escalier' : 'cette porte'}, comme sur le plan.`
    : 'Le bruit de la fouille a attiré une patrouille.';
}

/* ---------- coffres ---------- */

/**
 * Ouvre le coffre de la salle. Un coffre piégé se déclenche, sauf si quelqu'un l'a examiné avant avec
 * un résultat suffisant. Le verrou, lui, est l'affaire de la table : ouvrir, c'est dire qu'il a cédé.
 */
export function ouvrirCoffre(p: Partie, examen?: number): void {
  const s = salleIci(p);
  const k = s.coffre;
  if (!k || k.ouvert) return;
  k.ouvert = true;
  let debut = '';
  if (k.genre === 'piege') {
    if (examen != null && examen >= ddPerception(p)) debut = "Vous repérez l'aiguille dissimulée dans la serrure et vous l'évitez. ";
    else {
      const B = base(p.reglages.niveau);
      k.piege = { dd: B.dd, degats: lancerDegats(B.degats * 1.2).total };
    }
  }
  gagner(p, s, k.lot);
  k.resultat = `${debut}Dedans : ${texteLot(k.lot)}.`;
}
export function ajusterOr(p: Partie, delta: number): void {
  p.or = Math.max(0, p.or + delta);
}
export function basculerArbitre(p: Partie): void {
  p.arbitre = !p.arbitre;
}

/* ---------- sortie du donjon ---------- */

/** Le groupe quitte le donjon, fini ou non : on passe au bilan. Rien n'est perdu, on peut revenir. */
export function sortir(p: Partie): void {
  p.sorti = true;
  // Ce que le groupe a décidé en chemin l'attend dehors.
  for (const e of p.echos ?? []) {
    if (e.ou !== 'sortie' || e.fait) continue;
    e.fait = true;
    p.or += e.or ?? 0;
    p.echosSortie ??= [];
    p.echosSortie.push(e.t);
  }
}
export function revenir(p: Partie): void {
  p.sorti = false;
}
/** La table corrige le bilan : cet ennemi compte, ou ne compte pas, comme vaincu. */
export function compter(p: Partie, salle: number, id: string, oui: boolean): void {
  const m = p.salles[salle]?.combat?.monstres.find((x) => x.id === id);
  if (m) m.compte = oui;
}
export function compterSalle(p: Partie, salle: number, oui: boolean): void {
  for (const m of p.salles[salle]?.combat?.monstres ?? []) m.compte = oui;
}

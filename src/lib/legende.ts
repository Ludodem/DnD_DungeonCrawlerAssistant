import { casesDuPion, empreinte } from '../moteur/combat';
import { cachee } from '../moteur/partie';
import { DEFS, themeDe } from '../contenu';
import { regleDanger } from '../moteur/echelle';
import type { Decor, Dir, Monstre, Partie, Salle, Zone } from '../moteur/types';
import { couleurPion } from './couleurs';
import { degatsDe, metres } from './format';
import { couvre, estMobile } from '../moteur/decor';
import { caseDePorte, estEscalier, nomSortie } from '../moteur/generation';

/* Ce que la table doit savoir pour redessiner la salle et la jouer : chaque élément présent, son nom ici, sa règle. */

export interface Element {
  /** Sert à choisir la pastille de couleur. */
  cle: 'entree' | 'porte' | 'obstacle' | 'difficile' | 'abri' | 'danger' | 'haut' | 'bas' | 'escalier' | 'niveau' | 'ennemis';
  nom: string;
  regle: string;
  /** Pour les ennemis : la couleur de leurs pions. */
  couleur?: string;
}

const maj = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

const REGLES = {
  obstacle: 'infranchissable, bloque la vue',
  abri: 'abri partiel (+2 à la CA), se franchit comme un terrain difficile',
  difficile: 'terrain difficile',
};
function regleDuDanger(p: Partie): string {
  const d = regleDanger(p.reglages.niveau);
  const t = themeDe(p).danger;
  return `y entrer ou y finir son tour inflige ${d.des}d6 ${degatsDe(t.type)}, moitié sur une sauvegarde de ${t.carac} DD ${d.dd} réussie`;
}
const regleDuDecor = (p: Partie, t: Decor['t']): string => (t === 'danger' ? regleDuDanger(p) : REGLES[t]);
const nomDeZone = (z: Zone): string => `${maj(z.nom)}, ${z.t === 'haut' ? 'surélevé' : 'en contrebas'} de ${metres(z.hauteur / 1.5)} m`;
const regleDeZone = (z: Zone): string =>
  z.hauteur > 1.5
    ? "on passe par l'escalier, ou on grimpe (chaque case coûte double) ; une chute inflige 1d6 dégâts contondants et met À terre"
    : 'franchir le bord coûte 1 case de déplacement en plus';
/** Les pions ne sont sur le plan qu'au premier round : ensuite, ils ont bougé. */
const pionsPlaces = (s: Salle): Monstre[] => (s.combat && !s.combat.fini && s.combat.round === 1 ? s.combat.monstres.filter((m) => m.pos && !m.mort && !m.parti) : []);

export function elements(p: Partie, s: Salle): Element[] {
  const out: Element[] = [
    { cle: 'entree', nom: 'Votre entrée', regle: '' },
    { cle: 'porte', nom: 'Porte', regle: '' },
  ];
  if (!(Object.keys(s.portes) as Dir[]).some((k) => !estEscalier(k) && !cachee(s.portes[k]))) out.splice(1, 1);
  const presents = new Set(s.decors.map((d) => d.t));
  for (const t of ['obstacle', 'abri', 'difficile', 'danger'] as const) if (presents.has(t)) out.push({ cle: t, nom: maj(s.noms[t]), regle: regleDuDecor(p, t) });
  for (const z of s.zones) out.push({ cle: z.t, nom: nomDeZone(z), regle: regleDeZone(z) });
  if (s.zones.some((z) => z.escaliers.length)) out.push({ cle: 'escalier', nom: 'Marches', regle: '' });
  if ((Object.keys(s.portes) as Dir[]).some(estEscalier)) out.push({ cle: 'niveau', nom: 'Escalier vers un autre niveau', regle: '' });
  // Une ligne par type d'ennemi, à la couleur de ses pions.
  const places = new Set(pionsPlaces(s).map((m) => m.type));
  for (const t of Object.keys(s.combat?.lettres ?? {}).filter((x) => places.has(x)))
    out.push({ cle: 'ennemis', nom: `Pions ${s.combat!.lettres[t]} : ${DEFS[t].pluriel}, positions de départ`, regle: '', couleur: couleurPion(s.combat!.lettres[t]) });
  return out;
}

const caseDuMur = caseDePorte;

/** « B3 » : la colonne en lettre, la rangée en chiffre, comme sur le plan. */
export const nomDeCase = (x: number, y: number): string => `${String.fromCharCode(65 + x)}${y + 1}`;

/** Tout ce qui se trouve sur une case du plan, en clair : ce qu'on y voit, et la règle qui va avec. */
export function decrireCase(p: Partie, s: Salle, x: number, y: number): { titre: string; lignes: string[] } {
  const lignes: string[] = [];
  const ici = ([a, b]: [number, number]) => a === x && b === y;
  for (const m of pionsPlaces(s)) if (casesDuPion(m).some(ici)) lignes.push(`${m.label}, ${DEFS[m.type].nom} : sa position de départ${empreinte(m.type) > 1 ? ` (il occupe ${empreinte(m.type)} × ${empreinte(m.type)} cases)` : ''}.`);
  for (const k of Object.keys(s.portes) as Dir[]) {
    const porte = s.portes[k]!;
    if (cachee(porte) || !ici(caseDuMur(s, k, porte.pos))) continue;
    const vers = p.salles[porte.vers];
    const suite = p.depuis === k ? 'vous êtes entrés par là' : porte.verrou ? 'elle est verrouillée' : vers?.exploree ? `elle mène à : ${vers.nom}` : "vous ne savez pas encore où elle mène";
    lignes.push(`${maj(nomSortie(k).replace(/^(la |l')/, ''))} : ${suite.replace(/\belle\b/g, estEscalier(k) ? 'il' : 'elle')}.`);
  }
  if (s.entree && ici(caseDuMur(s, s.entree.dir, s.entree.pos))) lignes.push("L'entrée du donjon : la sortie est par là.");
  for (const d of s.decors) if (couvre(d, x, y)) lignes.push(`${maj(s.noms[d.t])} : ${regleDuDecor(p, d.t)}.${estMobile(s, d) ? ' Se déplace.' : ''}`);
  for (const z of s.zones) {
    if (x < z.x || x >= z.x + z.l || y < z.y || y >= z.y + z.h) continue;
    if (z.escaliers.some(ici)) lignes.push("Marches : on monte ou on descend ici sans grimper.");
    lignes.push(`${nomDeZone(z)} : ${regleDeZone(z)}.`);
  }
  if (!lignes.length) lignes.push('Sol dégagé : rien de particulier.');
  return { titre: `Case ${nomDeCase(x, y)}`, lignes };
}

/** Vrai si la salle a de quoi gêner un monstre qui marche. */
export const reliefGenant = (s: Salle): boolean => s.zones.some((z) => z.hauteur > 1.5) || s.decors.some((d) => d.t === 'danger');

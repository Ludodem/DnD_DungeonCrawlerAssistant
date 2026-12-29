/*
 * Les portraits des personnages. Le médaillon cadré reste sur l'appareil (jamais dans la partie), réduit
 * à un petit carré, et se retrouve par le nom du personnage d'une partie à l'autre.
 */
const CLEF = 'donjon-sans-mj:portraits';
/** Côté du portrait gardé, en pixels : net sur un médaillon de 48 px, même sur un écran très dense. */
export const COTE = 160;
const cle = (nom: string): string => nom.trim().toLowerCase();

function lire(): Record<string, string> {
  try {
    const o = JSON.parse(localStorage.getItem(CLEF) ?? '{}') as unknown;
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, string>) : {};
  } catch {
    return {};
  }
}
export const portraits = $state<{ par: Record<string, string> }>({ par: lire() });
export const portraitDe = (nom: string): string | undefined => (cle(nom) ? portraits.par[cle(nom)] : undefined);

function ecrire(): boolean {
  try {
    localStorage.setItem(CLEF, JSON.stringify(portraits.par));
    return true;
  } catch {
    return false;
  }
}

/*
 * Choisir un portrait se fait en deux temps, dans la même fenêtre (`Recadrage.svelte`) : on prend une image,
 * dans la galerie du groupe ou sur l'appareil, puis on la cadre. `url` vide : on en est au choix de l'image.
 */
export const recadrage = $state<{ demande: { nom: string; url: string | null } | null }>({ demande: null });

const liberer = (url: string | null | undefined): void => {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
};
/** Ouvre le choix du portrait d'un personnage. */
export function ouvrirPortrait(nom: string): void {
  if (!cle(nom)) return;
  annulerRecadrage();
  recadrage.demande = { nom, url: null };
}
/** L'image à cadrer : un fichier de l'appareil, ou l'adresse d'une image de la galerie. `null` revient au choix. */
export function prendreImage(source: File | string | null): void {
  const d = recadrage.demande;
  if (!d) return;
  liberer(d.url);
  d.url = source instanceof File ? URL.createObjectURL(source) : source;
}
export function annulerRecadrage(): void {
  liberer(recadrage.demande?.url);
  recadrage.demande = null;
}
/** Garde le portrait recadré (une image en `data:`). Faux si l'appareil a refusé de l'enregistrer. */
export function enregistrerPortrait(nom: string, image: string): boolean {
  if (!cle(nom)) return false;
  portraits.par[cle(nom)] = image;
  return ecrire();
}
export function retirerPortrait(nom: string): void {
  delete portraits.par[cle(nom)];
  ecrire();
}

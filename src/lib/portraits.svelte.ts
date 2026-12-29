/*
 * Les portraits des personnages. Ils restent sur l'appareil (jamais dans le dépôt ni dans la partie), réduits
 * à un petit carré, et se retrouvent par le nom du personnage d'une partie à l'autre.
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
 * Choisir un portrait se fait en deux temps : l'image choisie ouvre le recadrage (`Recadrage.svelte`), et c'est
 * lui qui enregistre le carré retenu.
 */
export const recadrage = $state<{ demande: { nom: string; url: string } | null }>({ demande: null });

export function demanderPortrait(nom: string, fichier: File): void {
  if (!cle(nom)) return;
  annulerRecadrage();
  recadrage.demande = { nom, url: URL.createObjectURL(fichier) };
}
export function annulerRecadrage(): void {
  if (recadrage.demande) URL.revokeObjectURL(recadrage.demande.url);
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

/*
 * Les portraits des personnages. Ils restent sur l'appareil (jamais dans le dépôt ni dans la partie), réduits
 * à un petit carré, et se retrouvent par le nom du personnage d'une partie à l'autre.
 */
const CLEF = 'donjon-sans-mj:portraits';
const COTE = 128;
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

/** Recadre l'image en carré (plutôt vers le haut, là où est le visage), la réduit et la garde. Faux si ça n'a pas marché. */
export async function choisirPortrait(nom: string, fichier: File): Promise<boolean> {
  if (!cle(nom)) return false;
  try {
    const image = await createImageBitmap(fichier);
    const cote = Math.min(image.width, image.height);
    const toile = document.createElement('canvas');
    toile.width = toile.height = COTE;
    toile.getContext('2d')!.drawImage(image, (image.width - cote) / 2, (image.height - cote) / 4, cote, cote, 0, 0, COTE, COTE);
    portraits.par[cle(nom)] = toile.toDataURL('image/jpeg', 0.82);
    return ecrire();
  } catch {
    return false;
  }
}
export function retirerPortrait(nom: string): void {
  delete portraits.par[cle(nom)];
  ecrire();
}

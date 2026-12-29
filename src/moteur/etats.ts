/*
 * Les états du jeu (À terre, Empoisonné…), pour les garder à l'œil sur un personnage. L'outil ne fait que les
 * rappeler : il ne connaît pas leur durée, c'est la table qui les retire.
 */
const MOTIFS: [string, RegExp][] = [
  ['À terre', /à terre/i],
  ['Agrippé', /agrippée?s?/i],
  ['Assourdi', /assourdie?s?/i],
  ['Aveuglé', /aveuglée?s?/i],
  ['Charmé', /charmée?s?/i],
  ['Effrayé', /effrayée?s?/i],
  ['Empoisonné', /empoisonnée?s?/i],
  ['Entravé', /entravée?s?/i],
  ['Étourdi', /étourdie?s?/i],
  ['Inconscient', /inconsciente?s?/i],
  ['Invisible', /\binvisibles?\b/i],
  ['Neutralisé', /neutralisée?s?/i],
  ['Paralysé', /paralysée?s?/i],
  ['Pétrifié', /pétrifiée?s?/i],
];

/** Les états que la table peut poser à la main. */
export const ETATS: string[] = MOTIFS.map(([nom]) => nom);

/** Les états nommés dans le texte d'une attaque (« la cible est Empoisonnée 1 minute »), sous leur nom de règle. */
export const etatsDans = (texte: string): string[] => MOTIFS.filter(([, motif]) => motif.test(texte)).map(([nom]) => nom);

/** Dans le texte d'une attaque, les seules phrases qui parlent de cet état : sa condition, sa durée. */
export function phrasesDe(texte: string, nom: string): string {
  const motif = MOTIFS.find(([n]) => n === nom)?.[1];
  if (!motif) return texte;
  const phrases = texte.split(/(?<=[.!?])\s+/).filter((ph) => motif.test(ph));
  return (phrases.length ? phrases.join(' ') : texte).trim();
}

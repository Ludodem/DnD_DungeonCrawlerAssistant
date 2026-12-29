/*
 * Sort ou capacité ? Un sort officiel se contre et peut dépendre d'une concentration ; une capacité
 * de monstre, non. Les scripts marquent le nom d'un sort avec sort(), et l'outil l'affiche comme tel.
 */
const MARQUE = '§';
export const sort = (nom: string): string => MARQUE + nom;

/** Le nom anglais de chaque sort utilisé, pour le retrouver dans les livres. */
export const ANGLAIS: Record<string, string> = {
  'Arme spirituelle': 'Spiritual Weapon',
  Bénédiction: 'Bless',
  Bouclier: 'Shield',
  'Boule de feu': 'Fireball',
  'Cécité/Surdité': 'Blindness/Deafness',
  Confusion: 'Confusion',
  'Cône de froid': 'Cone of Cold',
  'Contact glacial': 'Chill Touch',
  Contresort: 'Counterspell',
  'Esprits gardiens': 'Spirit Guardians',
  Fléau: 'Bane',
  Flétrissement: 'Blight',
  'Foulée brumeuse': 'Misty Step',
  Fracassement: 'Shatter',
  Graisse: 'Grease',
  'Immobilisation de personne': 'Hold Person',
  Injonction: 'Command',
  Lenteur: 'Slow',
  'Mains brûlantes': 'Burning Hands',
  'Moquerie cruelle': 'Vicious Mockery',
  'Mot de guérison': 'Healing Word',
  'Motif hypnotique': 'Hypnotic Pattern',
  'Murmures dissonants': 'Dissonant Whispers',
  'Rayon empoisonné': 'Ray of Sickness',
  Sommeil: 'Sleep',
  'Tempête de grêle': 'Ice Storm',
  'Tentacules noirs': 'Black Tentacles',
  Terreur: 'Fear',
  "Toile d'araignée": 'Web',
  'Trait de feu': 'Fire Bolt',
};
const CONNUS = Object.keys(ANGLAIS).sort((a, b) => b.length - a.length);

/** Le nom anglais d'un sort d'après son nom français, même suivi d'une précision (« Injonction : … »). */
export function anglais(nom: string): string | undefined {
  const cle = CONNUS.find((c) => nom.startsWith(c));
  return cle ? ANGLAIS[cle] : undefined;
}
/** « Lenteur (Slow) », ou le nom seul si l'anglais est inconnu ou identique. */
export function bilingue(nom: string): string {
  const en = anglais(nom);
  return en && en !== nom ? `${nom} (${en})` : nom;
}

export function lireNom(brut: string): { nom: string; sort: boolean; en?: string } {
  if (!brut.startsWith(MARQUE)) return { nom: brut, sort: false };
  const nom = brut.slice(MARQUE.length);
  return { nom, sort: true, en: anglais(nom) };
}

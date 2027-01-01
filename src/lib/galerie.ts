/*
 * Les portraits des personnages du groupe, livrés avec l'outil (`src/assets/portraits/`). On en choisit un pour
 * un personnage, puis on le cadre : le médaillon retenu reste sur l'appareil, comme pour une image importée.
 * Ces images sont publiques, comme tout le dépôt. Pour en ajouter une : déposer le fichier dans le dossier et
 * lui donner ici une courte description. Elles font partie du site construit, donc du cache hors ligne.
 */
export interface Image {
  url: string;
  description: string;
}

const DESCRIPTIONS: Record<string, string> = {
  'portrait-1': 'Peau de pierre, armure et trident',
  'portrait-2': 'Écailles bleues et éclairs',
  'portrait-3': 'Cheveux blancs, habits bariolés',
  'portrait-4': 'Armure, chapeau pointu et bâton',
  'portrait-5': 'Poings levés, oiseau de feu',
  'portrait-6': 'Longue tresse, épée à deux mains',
  'portrait-7': 'Écailles pâles, poing de lumière',
};

const fichiers = import.meta.glob<string>('../assets/portraits/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' });

export const GALERIE: Image[] = Object.entries(fichiers)
  .sort(([a], [b]) => a.localeCompare(b, 'fr', { numeric: true }))
  .map(([chemin, url]) => {
    const nom = chemin.split('/').pop()!.replace(/\.\w+$/, '');
    return { url, description: DESCRIPTIONS[nom] ?? 'Portrait' };
  });

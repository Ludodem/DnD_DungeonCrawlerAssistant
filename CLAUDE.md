# Donjon sans MJ : consignes pour Claude

Outil de table pour jouer un donjon de D&D 2024 sans maître du jeu. Ludovic en est le chef de produit et le testeur : il ne lit pas le code, et **il joue lui-même les donjons avec son groupe**.

## Ne jamais divulgâcher

- Ne décris jamais à Ludovic le contenu de `src/contenu/` : monstres, scripts, résistances, pièges, rencontres, trésors, ni dans la conversation, ni dans un message de commit, ni dans un nom de test visible.
- Parle du contenu par sa forme (« un nouveau monstre de mêlée », « une rencontre sociale de plus »), jamais par son détail.
- S'il demande explicitement à voir un élément, préviens d'abord que cela le lui gâchera.

## Principes du produit

- L'outil ne bloque jamais la table. Toute étape a une sortie décidée par les joueurs (tuer, retirer, clore, ouvrir, ignorer), et « Annuler » revient en arrière.
- Les joueurs jouent sur leur grille physique. L'outil ne connaît pas les positions : les scripts donnent des consignes que l'arbitre applique (« le PJ le plus proche »).
- Les monstres sont inconnus mais réguliers : un script déterministe par monstre, avec des signes visibles avant les gros coups. Seuls les dés sont aléatoires.
- Les chiffres des monstres restent cachés, sauf dans la « Vue arbitre ».

## Code

- Même base que `Ludodem/DnD_CharacterSheet` : Svelte 5, TypeScript, Vite, Vitest, noms en français.
- `src/moteur/` ne dépend d'aucune interface et tout y est testé. Une règle nouvelle arrive avec son test.
- `src/contenu/` décrit un donjon par des données et des scripts courts. Un nouveau donjon est un nouveau fichier de la même forme que `saline.ts`.
- La partie est du JSON pur (c'est la sauvegarde) : pas de classes ni de fonctions dedans. Si sa forme change, convertir les parties déjà enregistrées ou changer `v`.
- Avant de pousser : `npm test` et `npm run build`.

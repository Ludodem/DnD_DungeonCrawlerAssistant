# Donjon sans MJ

Outil de table pour jouer un donjon de D&D 2024 sans maître du jeu. Il génère un donjon révélé salle par salle, dit ce que font les monstres à leur tour et suit leurs points de vie cachés. Le groupe joue sur sa propre grille avec ses pions, et la table peut toujours passer outre l'outil.

Quatre donjons : **La Saline noyée**, **Le Fort de Malepierre**, **La Tour d'Orlende** et **La Crypte des Veilleurs**.

## Lancer

```
npm install
npm run dev      # en local
npm test         # tests du moteur
npm run build    # site statique dans dist/
```

Chaque `push` sur `main` teste, construit et publie le site sur GitHub Pages (`.github/workflows/site.yml`). Une fois ouvert sur un téléphone ou une tablette, le site fonctionne hors ligne et s'installe sur l'écran d'accueil.

## Organisation

- `src/moteur/` : les règles, sans interface. Génération du donjon, combat, actions de la table, bilan d'XP à la sortie, sauvegarde. Tout est testé dans `tests/`.
- `src/contenu/` : les donjons (un fichier par thème : salles, ambiances, pièges, rencontres, apparence des monstres) et la mécanique commune des monstres. **Ce dossier divulgâche tout** : qui compte jouer ne l'ouvre pas.
- `src/sections/` : l'interface, en Svelte.
- `prototype/` : la première version en une seule page, gardée pour mémoire.

La partie en cours est enregistrée dans le navigateur de l'appareil qui tient l'outil.

## Licence du contenu repris

Certains monstres reprennent les valeurs du SRD 5.2.1, sous un autre nom et une autre apparence.

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

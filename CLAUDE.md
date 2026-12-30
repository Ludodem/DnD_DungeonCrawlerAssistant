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
- La CA des ennemis est affichée : la table dit elle-même si une attaque touche. Les autres chiffres (PV, résistances, CR) restent cachés, sauf dans la « Vue arbitre ».
- Ordre de jeu (`ordre.ts`) : la table saisit l'initiative des personnages en début de combat, ce qui allume le bandeau (actif, à suivre, a déjà joué). Rien n'y oblige : sans initiative saisie, le combat se joue comme avant. L'ordre n'est qu'une proposition : la table donne la main à qui elle veut (`prendreLaMain`), personnages comme ennemis, parce que le groupe laisse les combattants d'un même camp qui se suivent échanger leurs tours. Toute action qui peut faire passer la main appelle `passerLaMain`. Portraits : le médaillon cadré d'un personnage reste sur l'appareil (`portraits.svelte.ts`), jamais dans la partie. Les images d'origine du groupe sont dans `src/assets/portraits/`, décrites dans `src/lib/galerie.ts` : elles sont publiques, n'y mettre que ce que Ludovic fournit pour cela.
- États des personnages (`etats.ts`) : l'outil pose l'état quand la table note qu'un personnage a pris une attaque dont le texte nomme un état de règle, et le retire si la saisie est corrigée ; il ne connaît pas les durées, la table retire l'état quand il prend fin. Nommer les états dans le contenu par leur nom de règle (« À terre », « Empoisonné »…) pour qu'ils soient reconnus.
- Repos court (`repos`) : une heure, interrompue deux fois sur six par une patrouille tant qu'il en reste ; sans guetteur qui l'entende, le groupe est surpris.
- Statistiques des personnages : tout passe par le journal (`p.journal`, des faits en JSON) et se calcule à la demande dans `stats.ts`. Désigner un personnage est facultatif : sans personne de désigné, les dégâts sont notés « non attribués » et rien ne bloque. Les dégâts comptés sont ceux que l'ennemi a encaissés (résistances comprises), regroupés par attaque (`attaque`).
- Réactions : chaque ennemi en a une par round (`reaction`), rendue au début de son tour. L'attaque d'opportunité se déclenche à la main et reprend la première attaque de corps à corps du script ; une réaction qui dépend du jet d'un PJ (Bouclier) est le seul cas où l'on saisit ce jet.
- La difficulté d'un test que la table choisit de tenter (social, crochetage, neutraliser un piège) reste cachée jusqu'à ce que le jet soit décidé : passer par le composant `Test.svelte`. Une sauvegarde imposée affiche son DD tout de suite.
- Règles propres à la table de Ludovic, à ne pas « corriger » vers les règles officielles : un coup critique inflige les dégâts normaux plus le maximum de tous les dés de l'attaque (`extra` dans `echelle.ts`) ; à égalité d'initiative les ennemis jouent avant les personnages ; un 20 naturel à l'initiative fait jouer avant tout le monde ; un 20 naturel à la fouille trouve toujours quelque chose (de l'or s'il n'y avait rien).
- Des ennemis qui arrivent de dehors (patrouille) entrent par une porte : leurs pions se placent devant elle, jamais au milieu de la salle.

## Code

- Même base que `Ludodem/DnD_CharacterSheet` : Svelte 5, TypeScript, Vite, Vitest, noms en français.
- `src/moteur/` ne dépend d'aucune interface et tout y est testé. Une règle nouvelle arrive avec son test.
- La partie est du JSON pur (c'est la sauvegarde) : pas de classes ni de fonctions dedans. Si sa forme change, convertir les parties déjà enregistrées ou changer `v`.
- Avant de pousser : `npm test` et `npm run build`.
- Habillage : `styles/base.css` porte la mise en page et les jetons de couleur, `styles/lanterne.css` l'habillage « à la lueur de la lanterne » (un seul thème, sombre ; parchemin pour ce qui se lit à voix haute et pour le plan ; une teinte par donjon via `data-donjon`). L'image d'en-tête de chaque donjon est dans `src/assets/themes/`, branchée dans `lib/decor.ts`. Pas d'image de monstre fournie par Ludovic : il devrait lire leur description.

## Contenu

- Un donjon est un thème : un fichier de `src/contenu/` de la même forme que `saline.ts`, inscrit dans `index.ts`. Il fournit ses textes, sa banque de types de salle, ses ambiances, les noms de ses décors, ses pièges, ses deux rencontres et la « peau » de chaque monstre.
- Calibrage : un combat vise le budget d'XP officiel du SRD (`budgetXp` : Tranquille = faible, Standard = modéré, Rude = élevé), jamais plus de trois pions de plus que de PJ ; `tests/calibrage.test.ts` le vérifie à tous les niveaux. Le CR des monstres inventés est estimé (`xp.ts`) avec des seuils de PV relevés sur les créatures du SRD. Si on touche à `base()` ou à un châssis, relancer ces tests.
- La mécanique des monstres est dans `chassis.ts` (chiffres et script), commune à tous les thèmes. Un thème n'en change que l'apparence, les noms d'attaque, les types de dégâts et les faiblesses. Un monstre s'appelle `thème.châssis`. À partir du niveau 5, les deux châssis de mêlée (`lourd`, `meute`) frappent deux fois à 0,8 et le `tireur` tire deux fois à 0,7 : leur XP estimé monte, donc le budget en place moins par combat. Repères relevés sur le SRD 5.2.1 (dégâts par round, médiane) : CR 1 = 10, CR 2 = 13,5, CR 3 = 21,5, CR 4 = 24, CR 5 = 26 ; au CR 3, 17 créatures sur 24 ont une attaque multiple.
- Une description de salle est assemblée : la phrase du type de salle, un détail tiré de ce type, et souvent une ambiance du thème. Pour plus de variété, ajouter des types et des détails, pas des descriptions entières.
- Les plans de salle sont dans `generation.ts` (`PLANS`), chacun avec un relief de 0 à 3. Chaque type de salle liste les plans qui lui vont. Le dosage par donjon (`doser`) garantit une majorité de salles simples et une ou deux salles marquantes : ne pas le contourner en ajoutant du décor partout.
- Meubles (`decor.ts`) : un « abri » peut couvrir plusieurs cases, son encombrement se lit dans son nom (un ensemble « X et Y » ou un lit : 2 × 2 ; une pièce longue : 2 × 1). La table peut déplacer ceux qui ne sont ni en pierre ni scellés. Tout code qui regarde les cases d'un décor passe par `casesDe` ou `couvre`.
- Pièges : de vrais pièges, tendus par quelqu'un, avec un mécanisme qu'on peut voir et désamorcer. Pas d'aléa naturel (sol glissant, plancher pourri) : c'est trop banal pour des aventuriers.
- Typographie : écrire les textes avec des espaces ordinaires ; `lib/typo.ts` pose les espaces insécables avant « ; : ! ? » à l'affichage.
- Le plan s'explique de deux façons qui doivent rester d'accord : la légende sous le plan (`elements`) et la bulle d'une case (`decrireCase`), toutes deux dans `lib/legende.ts` avec les mêmes textes de règle.
- Toute salle générée doit rester praticable (`praticable`) : on circule partout à pied, les portes sont dégagées, une zone à 3 m a son escalier.
- Certains monstres viennent du SRD 5.2.1 (`srd.ts`) : valeurs exactes du document, CR officiel, vrais sorts sous leur vrai nom, mais un nom et une allure inventés par thème. Ne reprendre que ce qui est dans le SRD (licence CC-BY-4.0, attribution dans `srd.ts`, le README et l'écran de préparation), jamais le Monster Manual. Relire le bloc à la source avant de l'ajouter ou de le modifier.
- Un combat surprenant ajoute un monstre spécial (rôle listé dans `speciaux` du thème) à une escorte réduite. Leur nombre par donjon est dosé dans `generation.ts` : un ou deux, jamais le premier combat.
- Sort ou capacité : tout ce qui est un sort dans l'outil est un sort officiel du SRD, sous son vrai nom, avec ses vrais effets, et son nom est marqué par `sort()` pour que l'interface l'affiche comme tel. Une capacité inventée ne porte jamais le nom d'un sort et n'est jamais marquée. Les lanceurs de sorts inventés (`traditions.ts`) ne lancent que des sorts officiels, d'un niveau d'emplacement accessible à un lanceur du niveau du groupe.
- Trésors (`tresor.ts`) : le nombre d'objets magiques d'un donjon suit l'XP qu'il rapporte, au rythme de la table « Magic Items Awarded by Level » du DMG 2024, plus l'excédent de 25 % que le livre admet ; les raretés suivent les seuils du d100 de sa table de rareté aléatoire. L'outil ne nomme que des consommables du SRD ; pour le reste il donne une rareté et une famille de tables du DMG, et la table tire dans le livre. Ne pas ajouter d'objets en dehors de ce budget. Les patrouilles attirées par une fouille restent des combats légers (cinq pions au plus, deux par donjon au plus).

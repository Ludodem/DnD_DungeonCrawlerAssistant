/* ATTENTION, DIVULGÂCHAGE. Tout le donjon « La Souche-Mère ». Qui compte y jouer ne lit pas ce fichier. */
import type { Theme } from '../moteur/types';
import { SCENES } from './scenes';
import { habiller, habillerEn } from './chassis';
import { CONSOMMABLES } from './commun';
import { habillerBlocs } from './srd';

/*
 * Le temple de Rillifane Rallathil sous le bois de Mir. Trois familles, qui ne se mêlent pas :
 * - la souillure (tous les châssis ordinaires), qui pousse sur ce qui meurt ici, pillards compris ;
 * - les gardiens du dieu (`gardes`), des bêtes de bois qui veillent sur les parties du Cœur : hostiles, sans
 *   états d'âme, et sans conséquence si on les abat ;
 * - les vivants, qu'on ne rencontre qu'en scène ou en rencontre : une elfe, un soldat, des pillards.
 */
export const temple: Theme = {
  id: 'temple',
  titre: 'La Souche-Mère',
  resume: 'Un temple elfe oublié sous un chêne mort, au milieu du bois de Mir.',
  verbe: 'Descendre sous la Souche',
  victoire: 'Le berceau est purifié',
  intro: "Le Cœur de Mir n'est pas né : les elfes le fabriquaient, de bois et de feuilles, dans un temple que la forêt cachait, et leur dieu lui donnait la vie. Le dernier a si bien gardé le bois que les elfes ont oublié le rite, puis le chemin. Il est mort. Depuis, les feuilles tombent, les sentiers se rouvrent, et les bûcherons de l'armée ont retrouvé le temple sous la souche d'un chêne colossal : la Souche-Mère. C'est Maelis, une très vieille chantre réfugiée avec les siens, qui vous l'a dit : il y pousse encore du vert, et le rite peut être refait. Elle n'en sait que des bribes. Il faut descendre jusqu'au berceau, tout en bas, et ne pas y arriver les mains vides. Elle y a envoyé six des siens ; aucun n'est revenu. L'armée tient un cordon autour de la Souche. Elle ne laisse passer aucun elfe. Vous, elle vous a laissés passer. Ce qu'elle compte faire de ce qui pousse en bas, son lieutenant ne l'a pas dit.",
  fin: "La Flétrissure se défait en eau noire, qui s'écoule entre les racines et ne revient pas. Dessous, le berceau est intact : un autel de racines vives, creux, au pied de l'effigie. Il reste à accomplir le rite.",
  entree: { n: 'La porte sous la Souche', t: "Un escalier s'enfonce entre les racines et débouche dans une salle basse, grise de moisissure. Vous n'avez pas posé le pied sur la dernière marche que quelque chose y remue déjà. L'air vous pèse sur la nuque : quelque chose, ici, ne veut pas de vous." },
  coeur: { n: 'Le berceau', t: "Une salle ronde, tout en bas. Au fond, les elfes ont sculpté dans une racine plus grosse que toutes les autres l'effigie de leur dieu : un chêne à hauteur de voûte, aux branches ouvertes. À son pied, un autel de racines tressées, creux, large comme une barque : le berceau. Une masse noire et luisante s'y est couchée comme dans un nid, et bat lentement.", plan: 'estrade' },
  salles: [
    { n: 'Salle des offrandes', ou: 'seuil', t: 'Des niches du sol à la voûte, chacune avec son offrande : un arc, une tresse, un jouet de bois.', details: ['Les offrandes les plus basses ont été raflées, niche après niche.', 'Une tresse de cheveux blonds est encore nouée de frais.', 'Une niche vide porte un nom gravé, et une date à venir.'], plans: ['vide', 'meuble', 'piliers'], noms: { abri: 'autel bas' } },
    { n: 'Vestiaire des chantres', petit: true, ou: 'seuil', t: 'Des patères de corne, des robes de lin vert tombées en poussière, des masques de feuilles séchées.', details: ['Une robe est encore debout, raide de moisissure.', 'Les masques ont tous la bouche ouverte.', 'Une flûte d’os est posée sur un banc, bouchée de blanc.'], plans: ['meuble', 'vide'], noms: { abri: 'coffres à robes' } },
    { n: 'Salle des veilles', ou: 'seuil', t: "Des bancs en cercle autour d'un foyer froid. Les elfes y attendaient l'éveil du Cœur, parfois des jours.", details: ['Des entailles sur un banc comptent des nuits : la dernière série est très longue.', 'Le foyer contient des cendres de feuilles, jamais de bois.', 'Une couverture pliée attend encore sur un banc.'], plans: ['meuble', 'vide', 'estrade'], noms: { abri: 'bancs de veille' }, haut: 'estrade des chantres' },
    { n: 'Galerie des saisons', t: 'Quatre fresques, une par mur : le même chêne au printemps, en été, à l’automne, en hiver.', details: ['La fresque de l’hiver est la seule que la moisissure n’a pas touchée.', 'Sous le chêne de l’été, une silhouette de bois tient un faon.', 'Quelqu’un a gratté le printemps au couteau, récemment.'], plans: ['piliers', 'vide', 'estrade'], haut: 'tribune des saisons' },
    { n: 'Pépinière', t: 'Des rangées de bacs de pierre pleins de terre noire, sous un puits de jour gris.', details: ['Rien n’y pousse plus, sauf un duvet pâle.', 'Des étiquettes d’écorce nomment des arbres que vous ne connaissez pas.', 'Un arrosoir de cuivre est encore plein, et l’eau en est claire.'], plans: ['encombre', 'meuble', 'bassins'], noms: { abri: 'bacs de pierre', difficile: 'terre répandue' }, bas: 'bassin d’arrosage' },
    { n: 'Atelier des tresseurs', t: 'Des établis, des écheveaux d’osier, des formes de bois à taille d’homme : un bras, une épaule, une main.', details: ['Une main d’osier inachevée a six doigts.', 'Les outils sont rangés par taille, sans un grain de poussière.', 'Un patron de cuir montre un visage, yeux clos.'], plans: ['meuble', 'encombre'], noms: { abri: 'établis de tresseur', difficile: 'osier répandu' } },
    { n: 'Ossuaire des bêtes', t: 'Des crânes de cerfs, de loups, de sangliers, rangés par espèce sur des étagères d’écorce : ceux que la forêt a rendus.', details: ['Plusieurs étagères sont vides, et la poussière y garde la trace des crânes.', 'Un crâne de cerf porte une couronne de feuilles fraîches.', 'Les orbites sont tournées vers la porte, toutes.'], plans: ['vide', 'piliers', 'fosse'], bas: 'fosse aux os' },
    { n: 'Galerie éventrée', t: 'Une racine morte a crevé la voûte en tombant ; la terre a coulé par la brèche et des feuilles mortes y tourbillonnent.', details: ['Par la brèche, on voit des branches nues et un ciel blanc.', 'Une corde de bûcheron pend par le trou, tranchée net.', 'La racine tombée est creuse, et quelque chose y a niché.'], plans: ['encombre', 'faille'] },
    { n: 'Salle des sèves', ou: 'fond', t: 'Des rigoles taillées dans le sol convergent vers un bassin. Ce qui y coule n’est plus de la sève.', details: ['Une seule rigole charrie encore un filet doré, mince comme un fil.', 'Le bassin fume, sans chaleur.', 'Des gobelets de bois sont alignés sur la margelle, renversés.'], plans: ['bassins', 'fosse', 'faille'], bas: 'bassin aux sèves' },
    { n: 'Chœur des racines', ou: 'fond', t: 'Des racines grosses comme des troncs traversent la salle de part en part ; on y a taillé des marches et des bancs.', details: ['Une racine est tiède sous la main, les autres non.', 'Des noms d’elfes sont gravés sur les bancs, par centaines.', 'Les racines vibrent, à peine, comme une corde qu’on vient de lâcher.'], plans: ['estrade', 'piliers', 'bastion'], haut: 'racine maîtresse' },
  ],
  vides: [
    { n: "Boyau de racines", t: "Un passage bas entre deux racines ; il faut se courber, et l'écorce est lisse à hauteur d'épaule, polie par des siècles de passages." },
    { n: "Alcôve du portier", t: "Une alcôve, une paillasse de fougères sèches, une cruche. Quelqu'un dormait ici pour garder la porte." },
    { n: "Cellier aux graines", t: "Des sacs de toile alignés, crevés par les souris. Il reste des glands, des faînes, des noyaux : tous ont germé, puis séché." },
    { n: "Palier aux lampes", t: "Des lampes de corne pendent à des crochets, éteintes depuis longtemps. Une seule a encore sa mèche." },
    { n: "Salle des sandales", t: "Des rangées de sandales d'écorce le long du mur, par paires : on se déchaussait avant d'aller plus loin." },
    { n: "Remise aux outils", t: "Des bêches de bois, des serpes, des paniers d'osier empilés. Tout est à sa place, sous un doigt de poussière." },
    { n: "Passage recousu", t: "Un couloir large, au sol de terre battue, que des racines fines ont commencé à recoudre d'un mur à l'autre." },
    { n: "Puits de jour", t: "Un conduit monte droit vers la surface ; il en tombe une lumière grise et, par moments, une feuille." },
    { n: "Lavoir", t: "Un bassin de pierre à sec, une rigole, des battoirs de bois. Le fond est tapissé de feuilles noires." },
    { n: "Chambre d'écho", t: "Une salle ronde et nue. Le moindre pas y revient deux fois." },
  ],
  ambiances: ['Une odeur de feuilles pourries monte du sol.', 'Quelque chose goutte, épais, pas loin.', 'La moisissure dessine des veines pâles sur les murs, et elles battent.', 'Une feuille morte tombe de la voûte, puis une autre.', "Très loin, un craquement de bois qu'on tord.", "L'air est tiède et humide, comme une haleine."],
  noms: { obstacle: 'racine dressée', difficile: 'feuilles pourries', abri: 'racine couchée', danger: 'nappe de spores' },
  haut: 'racine maîtresse',
  bas: 'creux entre les racines',
  danger: { type: 'poison', carac: 'Constitution' },
  defs: {
    ...habiller({
      essaim: { nom: 'Ver blême', pluriel: 'Vers blêmes', allure: "Des larves pâles, longues comme l'avant-bras, qui sortent du bois mort par poignées.", signe: '', mort: 'Il éclate en une eau grise.', a: ['Morsure'], types: ['perforant'], dep: 'Sort des racines et des murs de terre.', vul: ['feu'] },
      lourd: { nom: 'Tronc pourri', pluriel: 'Troncs pourris', allure: "Un tronc creux qui s'est remis debout sur ses racines, l'écorce gonflée de champignons.", signe: 'Des plaques d’écorce tombent et laissent voir du blanc.', mort: 'Il s’affaisse sur lui-même en une sciure humide.', a: ['Coup de branche', 'Nuage de spores'], types: ['contondant', 'poison'], signes: ['Ses champignons gonflent et se tendent, tous à la fois.'], res: ['perforant'], vul: ['feu'], imm: ['poison'] },
      tireur: { nom: 'Vesse noire', pluriel: 'Vesses noires', taille: 'Petite, 1 case', allure: 'Une boule fongique grosse comme un tonnelet, juchée sur trois pieds grêles, percée de pores qui se tournent vers vous.', signe: 'Elle se dégonfle d’un côté.', mort: 'Elle crève dans un soupir de poussière.', a: ['Aiguille de spores', 'Éclatement'], types: ['perforant', 'poison'], signes: ['Elle enfle jusqu’à doubler de volume.'], vul: ['feu'], imm: ['poison'] },
      meute: { nom: 'Pillard moisi', pluriel: 'Pillards moisis', allure: "Un homme en cuir de maraude, un sac de bronzes d'offrande à l'épaule, les yeux et la bouche pleins de moisissure blanche. Il court encore.", signe: 'Il crache une poussière blanche.', mort: "Il tombe, et la moisissure se retire de son visage : c'était un homme jeune.", a: ['Coutelas', 'Croc-en-jambe'], types: ['tranchant', 'contondant'], vul: ['radiant'], imm: ['poison'] },
      brute: { nom: 'Cerf relevé', pluriel: 'Cerfs relevés', allure: "La carcasse d'un grand cerf, tenue debout par la moisissure qui a remplacé ses muscles. Ses bois sont couverts de champignons.", signe: 'Un de ses bois se détache et pend.', mort: 'Il se couche enfin, comme une bête qui dort.', a: ['Charge', 'Ruade'], types: ['perforant', 'contondant'], signes: ["Sa peau se fend ; ce qui est dessous n'est plus un cerf."], res: ['nécrotique'], vul: ['radiant'], imm: ['poison'] },
      leurre: { nom: 'Phalène pâle', pluriel: 'Phalènes pâles', allure: 'Un papillon de nuit grand comme une main ouverte, aux ailes de moisissure, qui se tient à la lisière de la lumière.', signe: 'Ses ailes s’effilochent.', mort: 'Il tombe en tournoyant, et n’est plus qu’une poussière.', a: ["Poudre d'ailes", 'Appel'], types: ['poison', 'psychique'], signes: ['Ses ailes dessinent un visage que vous connaissez.'], res: ['contondant', 'perforant', 'tranchant'], vul: ['feu'], imm: ['poison'] },
      boss: { nom: 'La Flétrissure', pluriel: 'La Flétrissure', allure: "Une masse noire et luisante, couchée dans le berceau comme dans un nid, d'où partent des filaments pâles vers tous les murs.", signe: 'Des pans entiers s’en détachent et fondent.', mort: "Elle se défait en eau noire, qui s'écoule entre les racines et ne revient pas.", a: ['Filament', 'Bouffée de pourriture', 'Racine étrangleuse'], types: ['contondant', 'nécrotique', 'contondant'], signes: ["Elle s'arrache du berceau et se met à ramper.", 'Les filaments des murs se tendent et vibrent.'], ponte: 'Des larves pâles tombent de ses flancs et se tortillent vers vous.', res: ['nécrotique'], vul: ['radiant'], imm: ['poison'] },
      lanceur: { nom: 'Chantre creux', pluriel: 'Chantres creux', allure: "Le corps d'une prêtresse elfe, debout depuis des siècles dans sa niche, que la moisissure fait parler d'une voix qui n'est pas la sienne.", signe: 'Sa mâchoire se décroche.', mort: 'Elle se rassoit dans sa niche, et la moisissure la quitte.', a: [], types: [], signes: ['Elle lève une main, et les veines pâles des murs convergent vers elle.'], tradition: 'necromancie', res: ['nécrotique'], vul: ['radiant'], imm: ['poison'] },
      gardien: { nom: 'Garin la Serpe', pluriel: 'Garin la Serpe', allure: 'Un grand rouquin en cuir de maraude, une serpe de bûcheron dans chaque main, deux hommes sur ses talons.', signe: 'Il jure et recule d’un pas.', mort: "Il tombe sur son sac, qui se crève : des bronzes d'offrande roulent partout. Ses deux hommes détalent.", a: ['Serpe', 'Bluff de maraudeur'], types: ['tranchant', 'psychique'] },
    }),
    // Les gardiens du dieu : des bêtes de bois, hors des compositions ordinaires.
    loup: habillerEn('meute', { nom: "Loup d'écorce", pluriel: "Loups d'écorce", allure: "Un loup fait de lames d'écorce et de ronces, sans yeux, qui tourne la tête vers vous avant que vous ayez fait un bruit.", signe: "Des plaques d'écorce s'en détachent.", mort: "Il se défait en un tas d'écorce et de ronces. Un brin y reverdit aussitôt.", a: ['Morsure', 'Plaquage'], types: ['perforant', 'perforant'], res: ['poison'], vul: ['feu'] }),
    ours: habillerEn('brute', { nom: 'Ours de racines', pluriel: 'Ours de racines', allure: 'Une bête massive tressée de racines, grande comme un chariot, couchée en travers du lieu béni. Elle se lève sans hâte.', signe: 'Ses racines se desserrent, on voit le jour au travers.', mort: 'Elle se couche, et ses racines retournent à la terre une à une.', a: ['Charge', 'Coup de patte'], types: ['contondant', 'tranchant'], signes: ['Ses racines se dénouent : elle frappe désormais sans retenue.'], res: ['perforant', 'poison'], vul: ['feu'] }),
  },
  blocs: habillerBlocs({}),
  // Les deux combats surprenants du temple sont des combats de gardiens, sans escorte de souillure.
  // On se bat dès l'entrée, pour se mettre en jambes ; la fresque attend dans la salle suivante.
  chauffe: 0.6,
  // Ceux que Maelis avait envoyés : deux d'entre eux ne sont pas allés loin.
  corps: [
    { t: "Contre un mur, un elfe est assis, la tête sur la poitrine, un panier d'osier renversé à côté de lui. La moisissure lui monte jusqu'aux épaules ; elle ne l'a pas relevé.", fouille: "Dans le panier, des outres de sève claire, encore scellées : deux d'entre elles valent chacune une potion de soins. À son poignet, un bracelet de cheveux tressés, que vous détachez.", objets: [CONSOMMABLES.commun![0], CONSOMMABLES.commun![0]], dehors: "Vous remettez à Maelis le bracelet de cheveux tressés. Elle le reconnaît, le serre dans son poing, et vous dit le nom de celui qui le portait." },
    { t: "Un elfe gît en travers du passage, face contre terre, deux carreaux d'arbalète dans le dos. Il a rampé jusqu'ici depuis l'entrée ; la traînée se voit encore.", fouille: "Sous lui, un étui de cuir qu'il protégeait de son corps : {or} po en vieilles pièces elfiques, et une feuille pliée où une main tremblée a noté les paroles d'une berceuse. Le dernier couplet parle d'un berceau, et de ce qu'on y laisse.", or: 0.6, dehors: "Vous rendez à Maelis la feuille pliée. C'est son écriture. Elle ne vous demande pas où vous l'avez trouvée." },
  ],
  speciaux: { harde: [], veilleur: [] },
  gardes: { harde: [['loup', 1]], veilleur: [['ours', 0.65], ['loup', 0.35]] },
  pieges: {
    herse: { n: 'Herse de ronces', vu: 'Des ronces sèches sont tressées serré sous la voûte du passage, retenues par une cheville de bois reliée au seuil.', parade: 'Outils de voleur pour bloquer la cheville, ou Acrobaties de groupe pour passer sans toucher le seuil', declenche: 'La cheville saute et la herse tombe.', qui: "les deux premiers PJ dans l'ordre de marche", carac: 'Dextérité', type: 'perforant', echec: 'la cible est Entravée jusqu’à la fin de son prochain tour', moitie: true, mult: 1.4 },
    dards: { n: 'Dards des chantres', vu: 'Des trous gros comme le pouce percent les deux murs à hauteur de poitrine, bouchés de cire verte. Une dalle du milieu est un peu plus haute que les autres.', parade: 'Outils de voleur pour caler la dalle, ou Athlétisme pour sauter par-dessus', declenche: 'Des dards de bois dur jaillissent des deux murs.', qui: 'le PJ en tête de marche et celui qui le suit', carac: 'Dextérité', type: 'poison', echec: 'la cible est Empoisonnée pendant 1 minute (nouvelle sauvegarde à la fin de chacun de ses tours)', moitie: true, mult: 1.3 },
    resine: { n: 'Gouttière de résine', vu: "Une gouttière de bois court au-dessus de la porte, pleine d'une résine ambrée ; une cordelette la relie au loquet.", parade: 'Outils de voleur pour trancher la cordelette sans la tendre, ou Escamotage pour soulever le loquet de loin', declenche: "La gouttière bascule, et la résine s'enflamme au contact de l'air.", qui: 'le PJ qui ouvre la porte et toute créature à 1 case de lui', carac: 'Dextérité', type: 'feu', echec: '', moitie: true, mult: 1.5 },
  },
  rescape: {
    titre: 'Ilsevel, éclaireuse du bois de Mir',
    accroche: "Une elfe est adossée au mur, un carreau d'arbalète cassé dans la cuisse, un arc bandé pointé sur vous. Sa main tremble. « Pas un pas. Vous n'êtes pas de l'armée, et vous n'avez pas le blanc aux yeux. Qui vous envoie ? »",
    gagne: "Au nom de Maelis, Ilsevel baisse son arc et vous laisse panser sa cuisse. « Nous étions six. Les soldats nous ont tiré dessus à l'entrée, et la moisissure a fait le reste. Je ne descendrai pas plus bas sur cette jambe. » Elle vous tend la clef de chantre qu'elle portait au cou, puis trace le temple du bout du doigt dans la poussière : la carte montre désormais ce qui vous attend. « Les vers blêmes craignent la flamme. Et Maelis disait : ce qu'on dépose au berceau ne suffit pas, il faut y laisser quelque chose de soi. Vous avez nettoyé le chemin derrière vous : remonter, lentement, je peux. Descendre et me battre, non. Je dirai aux miens qui est allé en bas. »",
    plie: "Ilsevel vous jette la clef de chantre aux pieds et détourne la tête. « Prenez. Vous ne valez pas mieux que ceux du cordon. » Vous n'en tirerez rien d'autre.",
    laisse: 'Vous la laissez contre son mur. Elle ne baisse pas son arc avant que vous ayez disparu.',
    rate: 'Sa flèche part.',
    rateType: 'perforants',
    fuite: 'Puis Ilsevel serre les dents et ne répond plus à rien.',
    indice: { chassis: 'essaim', degats: 'feu' },
    dehors: {
      gagne: "Ilsevel est ressortie avant vous, portée par deux des siens qui guettaient à la lisière. C'est par elle que les elfes savent qui est descendu sous la Souche, et ce que vous y avez fait.",
      plie: "Ilsevel est ressortie avant vous. Chez les elfes, on sait que des étrangers sont descendus, et qu'ils ont menacé une blessée pour une clef.",
      rate: "Ilsevel est ressortie avant vous. Chez les elfes, on sait seulement que des étrangers en armes sont descendus, et qu'elle ne leur a pas fait confiance.",
      laisse: "À la lisière, deux elfes guettent encore. Personne n'a vu ressortir leur éclaireuse.",
    },
  },
  gardien: {
    titre: 'Garin la Serpe et ses hommes',
    accroche: "Trois hommes en cuir de maraude ont barricadé le passage avec des bancs. Leur chef, une serpe dans chaque main, vous sourit de toutes ses dents. « Le temple est à tout le monde, mais ce couloir-ci est à moi. On paie, ou on fait le tour. Il n'y a pas de tour. »",
    accepte: 'Garin empoche et fait tirer un banc.',
    gagne: "« Un conseil, c'est offert : la saleté noire d'en bas, on lui a montré un cierge d'autel. Elle a reculé comme une limace sous le sel. C'est la lumière sainte qu'elle craint. »",
    triche: '« On me prend pour un bûcheron ? » Le prix vient de doubler.',
    laisse: 'Garin vous regarde partir en se curant les dents avec sa serpe.',
    indice: { chassis: 'boss', degats: 'radiant' },
    sansFaveur: true,
  },
  clef: { n: 'Clef de chantre', t: 'Ouvre les portes verrouillées du temple.' },
  coffre: "un coffre d'écorce cerclé de racines",
  forme: { sens: 'B', parEtage: 5, max: 3, l: 7, h: 5, etale: true, suite: "Dans un angle, un escalier taillé dans une racine s'enfonce vers le niveau du dessous.", retour: "Dans un angle, l'escalier taillé dans une racine remonte vers le niveau du dessus.", niveaux: ['Sous la Souche', 'Les racines', 'Le pivot'] },
  rite: {
    quoi: 'Cœur',
    pieces: [
      { n: "le Visage d'écorce", t: "Une racine grosse comme un tronc crève le mur, puis replonge dans le sol. Là où elle affleure, des tiges vertes, fines comme des veines, en sortent et se rejoignent sur une niche : elles y nourrissent un masque d'écorce aux yeux clos, qui pousse à même la pierre. La moisissure n'approche pas." },
      { n: 'le Nœud de cœur', t: "Une racine crève le dallage sur trois pas, puis replonge. De son dos partent des tiges vertes qui se nouent autour d'une loupe de bois grosse comme deux poings, tenue au-dessus du sol : elle bat, très lentement. La moisissure s'arrête à un pas." },
      { n: 'la Ramure', t: "Une racine court sous la voûte et laisse pendre des tiges vertes jusqu'au sol. Elles y tiennent debout deux branches jumelles, nues, parfaitement symétriques, tièdes sous la main. Autour, pas un fil de moisissure." },
      { n: 'les Mains de ronce', t: "Une racine affleure au ras du sol, lisse comme un dos de bête. Des tiges vertes en sortent et tressent, sur une pierre plate, deux gerbes de ronces en forme de mains ouvertes. La moisissure contourne la pierre." },
      { n: 'le Manteau de feuilles', t: "Une racine descend le long du mur, de la voûte au sol. Des tiges vertes s'en écartent en éventail et portent un rideau de feuilles, les seules de tout le bois, qui tient ensemble sans fil ni branche. Derrière, le mur est propre." },
    ],
    prise: "Les tiges se dénouent d'elles-mêmes et la partie vous reste dans les mains, tiède, comme un fruit mûr. Portez-la jusqu'au berceau.",
    berceau: "Le berceau est l'autel de racines, au pied de l'effigie du dieu, où l'on dépose les parties du Cœur. Le rite fait le reste : les racines les lient, complètent ce qui manque si le dieu le veut, et le souffle vient. Il ne vient que contre un don, posé devant l'autel. Plus vous avez réuni de parties et plus vous donnez, plus le Cœur sera entier.",
    dons: {
      butin: { nom: 'Rendre au temple ce que vous y avez pris', cout: "Tout l'or et tous les objets trouvés ici sont perdus.", t: "Vous rendez au temple ce que vous lui avez pris. L'or et le reste s'enfoncent entre les racines comme dans de l'eau." },
      objet: { nom: 'Donner un objet magique du groupe', cout: "La table choisit l'objet. Il est détruit.", t: "L'objet déposé noircit, se fend, et tombe en terre fine. Ce qu'il contenait passe dans le bois." },
      serment: { nom: 'Prêter serment au bois de Mir', cout: "Un personnage, ou plusieurs, se lie à la forêt. Aucun malus : c'est un engagement pour la suite de la campagne.", t: "Un serment est prêté devant le berceau, par {qui}. Les mots sont à peine dits que le bois les a pris : une feuille de chêne, verte, s'est posée sur la main qui a juré, et ne s'en va pas." },
    },
    corps: {
      entier: "Les parties se cherchent dans le berceau, se trouvent, et les racines du berceau montent les coudre une à une. Ce qui se redresse a un visage, des mains, une ramure, un manteau de feuilles.",
      diminue: "Les parties se cherchent dans le berceau. Là où il en manque, les racines du berceau tressent ce qu'elles peuvent : un bras plus court, un flanc de bois nu. Ce qui se redresse boite, mais se redresse.",
      fragile: "Les parties sont trop peu nombreuses pour faire un corps. Les racines du berceau les enveloppent pourtant, et tressent autour d'elles une forme petite, voûtée, pas plus haute qu'un enfant.",
    },
    suite: {
      entier: "Il ouvre les yeux. Le Cœur de Mir vous regarde, tous, un par un, sans colère. Puis il sort du berceau et monte vers la Souche ; derrière lui, la moisissure se retire des murs, et le poids qui vous tenait la nuque depuis l'entrée s'en va. Le dieu a pardonné.",
      diminue: "Il ouvre les yeux. Le Cœur de Mir vous regarde, puis sort du berceau et monte vers la Souche, lentement, en s'appuyant aux murs. La moisissure recule sur son passage. Le poids sur votre nuque s'allège : le dieu vous laisse repartir.",
      fragile: "Il ouvre les yeux, mais ne quitte pas le berceau. Il s'y assied et pose ses mains sur les racines. Autour de lui, sur quelques pas, la moisissure blanchit et tombe. C'est tout ce qu'il peut tenir. Le dieu ne dit rien : ce qui a été commencé reste à finir.",
    },
    rien: "Vous n'avez rien à déposer dans le berceau. Le berceau est purifié, mais vide : il attendra que quelqu'un lui apporte de quoi faire un Cœur.",
    sansDon: "Vous déposez les parties, et vous n'offrez rien. Le berceau attend, longtemps. Puis les racines se relâchent, et les parties retombent au fond de l'autel, inertes. Le dieu n'a pas répondu.",
    lien: { test: 'Religion', dd: 13, r: "Cette racine n'est celle d'aucun arbre du bois : elle est trop vieille, et elle vient de trop loin. C'est celle du grand chêne de la fresque. Sa sève monte par ces tiges et façonne ce que vous voyez. Le lieu est relié au dieu lui-même : c'est lui qui fabrique ici, partie par partie, un nouveau Cœur.", rate: "Une racine, des tiges, et quelque chose qui pousse au bout. Vous ne sauriez dire d'où cela tire sa force." },
    perdue: "La racine est noire, les tiges sont cassantes comme du verre. Par terre, une flaque d'huile brûlée et un tonnelet vide. Ce qui poussait ici n'est plus que de la cendre.",
    dehors: {
      entier: "En trois jours, le vert a gagné une lieue autour de la Souche. Le bois qui revient est plus dru qu'avant, et il se défend : les haches s'y ébrèchent, les sentiers se referment derrière les coupeurs. Le lieutenant a levé le cordon ; l'armée devra trouver son bois ailleurs, et elle sait à qui elle le doit. Chez les elfes, Maelis a fait chanter le retour : les réfugiés rentreront avant l'hiver, et le bois de Mir vous est ouvert, à vous, aussi longtemps qu'il tiendra debout.",
      diminue: "Autour de la Souche, le vert revient, lentement, par taches. Le nouveau Cœur ne peut pas être partout : la lisière reste grise, et l'armée y coupe encore, en comptant les saisons qui lui restent. Son lieutenant a noté vos noms. Chez les elfes, Maelis parle d'un bois convalescent ; quelques familles sont rentrées veiller sur lui. Elles savent ce qu'elles vous doivent, et ce qui manque.",
      fragile: "Sur cent pas autour de la Souche, la mousse est verte. C'est tout. L'armée a reculé son cordon d'autant, haussé les épaules, et repris ses coupes partout ailleurs. Chez les elfes, on sait qu'un Cœur vit en bas, petit, et qu'il attend. Maelis vous fait dire que ce n'est pas fini, et que ce n'est pas rien.",
      echec: "Le bois de Mir est toujours gris. L'armée élargit ses coupes, et ses sapeurs redescendront sous la Souche dès que la voie sera sûre. Chez les elfes, on a cessé d'attendre des nouvelles du temple.",
    },
  },
  scenes: SCENES.temple,
  curiosites: {
    plan: { n: 'Loge du jardinier', ou: 'seuil', t: "Une table de pierre où le temple est gravé en creux, salle par salle. De la résine durcie remplit certaines rigoles, pas toutes.", test: 'Investigation ou Nature', reussite: 'Les rigoles pleines sont les passages où l’on circule encore.' },
    savoir: { n: 'Herbier des chantres', t: "Des feuilles pressées entre des plaques de verre, par centaines, chacune avec sa note en elfique. Les dernières plaques montrent des feuilles tachées de blanc, et les notes y sont plus longues.", test: 'Nature ou Arcanes', reussite: 'Les notes décrivent la tache blanche, et ce qui la fait reculer.' },
    abri: { n: 'Cellule de veille', t: "Une cellule ronde, tapissée de mousse sèche, sans un fil de moisissure : quelque chose ici la tient encore dehors. Les portes sont des vantaux de chêne vif, qui se referment d'eux-mêmes.", test: '', reussite: 'Vantaux clos, rien n’entre : la souillure elle-même reste au seuil.' },
    reserve: { n: 'Tronc des pèlerins', ou: 'seuil', t: "Un tronc creux, dressé comme une colonne, percé d'une fente à hauteur de main. Des générations y ont glissé des pièces. Il n'a ni porte ni serrure : seulement une cheville de bois, placée haut.", test: 'Athlétisme ou Outils de voleur', reussite: 'Les offrandes de plusieurs siècles, en pièces de tous les règnes.' },
  },
  indices: ["Une racine sonne creux quand on la frappe.", "Un pan de moisissure a été gratté, puis recollé.", "Une niche d'offrande est plus profonde que ses voisines."],
  famille: 'Relics',
};

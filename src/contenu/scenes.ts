import type { DefScene } from '../moteur/types';

/*
 * Les scènes des salles calmes : une situation ouverte, sans jet imposé. La table questionne, regarde de près,
 * puis décide. Les réponses se lisent à voix haute, une à une, par celui qui anime : il les découvre avec les
 * autres. Les suites d'un choix ne sont pas annoncées ; certaines ne reviennent qu'au cœur du donjon ou à la sortie.
 *
 * Écrire une scène : quelqu'un ou quelque chose qui demande, trois ou quatre sujets à creuser (dont un derrière
 * un test, qui change ce qu'on comprend de la situation), et des choix dont aucun n'est le bon d'évidence.
 * `{or}` dans un texte est remplacé par la somme gagnée.
 *
 * Cohérence, à vérifier pour chaque scène :
 * - Qui est là a une raison d'y être, lisible dans le texte : il est du lieu, il y est retenu, ou il y est entré par
 *   un passage court. Personne ne se promène dans un donjon dangereux.
 * - Une suite au cœur ne met en jeu que ce qui peut y être avant le groupe, et le texte dit comment : une créature du
 *   lieu, une bête qui file devant, une voix qui passe par l'eau, les conduits ou les miroirs. Jamais quelqu'un que le
 *   groupe a laissé derrière lui à pied.
 * - « Un ennemi de moins » retire quelqu'un qui aurait été au combat final dans tous les autres cas, y compris si le
 *   groupe n'a jamais vu la scène. « Un ennemi de plus » ajoute quelqu'un qui n'y aurait pas été. Comparer chaque
 *   choix aux autres, et à la scène jamais jouée.
 * - Une suite à la sortie ne montre que ceux qui ont pu sortir.
 */

const saline: Record<string, DefScene> = {
  paie: {
    n: 'Quai de chargement',
    ou: 'seuil',
    t: "Un quai de planches le long d'une voie. Trois corps sont alignés sous une bâche, les bottes dépassent. À côté, un sac de toile cacheté à la cire, marqué « Paie, équipe du fond », et une liste de noms clouée à un poteau.",
    sujets: [
      { q: 'Regarder les corps', test: 'Médecine ou Investigation', dd: 12, r: "Des sauniers, morts depuis une semaine, mais pas de la main des creux : un éboulement les a écrasés. Quelqu'un les a remontés jusqu'ici et leur a fermé les yeux.", rate: 'Des sauniers, morts depuis une semaine. Vous ne sauriez dire de quoi.' },
      { q: 'Lire la liste', r: "Onze noms. Trois sont barrés d'un trait, d'une main qui tremblait. En bas : « Pour les veuves, si je ne remonte pas. O. »" },
      { q: 'Ouvrir le sac', r: "Onze bourses nouées, chacune à un nom. De quoi faire vivre onze familles tout un hiver." },
    ],
    choix: [
      { nom: 'Prendre la paie pour vous', issue: 'Les bourses pèsent bon poids : {or} po. Personne ne vous a vus.', suites: [{ quoi: 'or', k: 1.5 }, { quoi: 'echo', ou: 'sortie', t: "En haut de la descenderie, des femmes attendent, un fichu sur la tête. L'une d'elles demande si vous avez vu un sac cacheté, en bas. Elle lit la réponse sur vos visages avant que vous ne la donniez. Le bourg vous paie ce qui était convenu, et personne ne vous offre à boire." }] },
      { nom: 'Remonter la paie aux familles', issue: "Vous chargez le sac. Il vous encombrera jusqu'à la sortie, et il n'est pas à vous.", suites: [{ quoi: 'echo', ou: 'sortie', or: 2, t: "En haut de la descenderie, des femmes attendent. Vous leur remettez le sac ; elles comptent onze bourses et n'en reviennent pas. Le soir même, le bourg se cotise : on vous remet {or} po, en petite monnaie, dans un bonnet." }] },
      { nom: 'Laisser le sac où il est', issue: "Vous laissez le quai comme vous l'avez trouvé.", suites: [{ quoi: 'echo', ou: 'sortie', t: "En haut, on vous demande si vous avez vu la paie de l'équipe du fond. Vous dites où elle est. Deux hommes prennent une lanterne et descendent la chercher." }] },
    ],
  },
  veilleuse: {
    n: 'Niche de la veilleuse',
    t: "Une niche taillée dans le sel, une lampe morte, un banc. Un saunier y est assis, la peau grise et craquelée comme une croûte. Il ne se lève pas. Il tient contre lui un petit casque de cuir, de ceux qu'on donne aux gamins qui poussent les wagonnets, et ses lèvres remuent sans bruit.",
    sujets: [
      { q: 'Lui parler', r: "Il met longtemps à tourner la tête. « Mon petit… est remonté ? » La voix est du sable qu'on verse. Il ne dit rien d'autre, quoi que vous demandiez." },
      { q: "L'examiner", test: 'Médecine ou Arcanes', dd: 13, r: "Le sel l'a pris jusqu'au cou. Ce qui le retient, c'est d'attendre : tant qu'il attend une réponse, il reste un homme, assis là. Le jour où il l'aura, quelle qu'elle soit, il n'aura plus de raison de tenir.", rate: "Vous ne sauriez dire s'il est encore un homme ou déjà l'une de ces choses." },
      { q: 'Regarder le casque', r: "Un nom est gravé dedans au couteau : Tiennot. Le cuir est sec. Personne ne l'a porté depuis des jours." },
    ],
    choix: [
      { nom: "L'achever tant qu'il est encore un homme", issue: 'Il ne se défend pas. À la fin, il lâche le casque.', suites: [{ quoi: 'echo', ou: 'sortie', t: "En haut, parmi les femmes, un gamin trop grand pour son âge regarde vos mains. Il cherche un casque. Il ne demande rien." }] },
      { nom: 'Lui dire que son fils est remonté', issue: "Quelque chose se détend dans son visage. Il montre le fond de la galerie et trace des traits dans le sel du banc, un par galerie. Puis il pose le casque, et il se lève. Il passe devant vous sans vous voir et s'enfonce vers le fond, du pas égal des creux.", suites: [{ quoi: 'plan' }, { quoi: 'echo', ou: 'coeur', effet: 'renfort', t: "Parmi ceux qui gardent le Cœur, vous en reconnaissez un à sa façon de tenir le bras, comme s'il portait encore quelque chose. Il est descendu avant vous." }] },
      { nom: 'Lui promettre de chercher son fils, et le laisser attendre', issue: "Il hoche la tête, lentement, et serre le casque. Il attendra. En échange, par bribes, il vous dit ce qui a fait reculer les choses le jour où il s'est réfugié ici.", suites: [{ quoi: 'savoir' }, { quoi: 'echo', ou: 'sortie', t: "En haut, un gamin trop grand pour son âge attend avec les femmes. C'est Tiennot. Son père est en bas, assis dans une niche, et il l'attend encore. À vous de dire ce que vous lui répondez." }] },
    ],
  },
  citerne: {
    n: 'Citerne close',
    ou: 'fond',
    t: "Une citerne ronde, fermée d'une grille cadenassée. Dessous, la saumure est claire, presque belle. Quelque chose y tourne lentement, grand comme un veau, et une voix en monte, mouillée, polie : « Vous cherchez la mère. Je sais ce qui la fend. Ouvrez, et je vous le dis. »",
    sujets: [
      { q: '« Qui es-tu ? »', r: "« Un enfant de la maison. Le dernier qu'elle n'a pas repris. Elle a faim de ses petits quand le sel manque. »" },
      { q: '« Que feras-tu, une fois libre ? »', test: 'Perspicacité', dd: 14, r: "« Je remonterai par les eaux, loin d'elle. » La voix ne ment pas sur la mère. Elle ment sur le reste : ce qui tourne là-dessous n'ira pas se cacher. Il a faim, lui aussi.", rate: "« Je remonterai par les eaux, loin d'elle. Vous ne me reverrez pas. » Rien ne vous permet d'en douter." },
      { q: 'Regarder la grille', r: "Du fer neuf, posé à la hâte par-dessus l'ancienne margelle. Quelqu'un a gravé au burin : NE PAS NOURRIR." },
      { q: 'Exiger le secret avant d’ouvrir', test: 'Persuasion ou Intimidation', dd: 15, r: "Un long silence, puis : « Soit. Le fracas la fend. Criez, cognez, faites tonner : elle ne le supporte pas. Maintenant, ouvrez. »", rate: "« Non. La grille d'abord. » L'eau se referme sur la voix.", suites: [{ quoi: 'savoir', cle: 'boss', degats: 'tonnerre' }] },
    ],
    choix: [
      { nom: 'Ouvrir la grille', issue: "La chose se hisse, ruisselante, et tient parole : « Le fracas la fend. Faites tonner. » Puis elle glisse dans une rigole et disparaît vers le fond.", suites: [{ quoi: 'savoir', cle: 'boss', degats: 'tonnerre' }, { quoi: 'echo', ou: 'coeur', effet: 'renfort', t: "Dans l'eau noire, au pied du Cœur, une forme que vous connaissez tourne lentement. Elle est rentrée à la maison." }] },
      { nom: 'La tuer à travers la grille', issue: "Elle ne peut ni fuir ni se défendre. L'eau met longtemps à redevenir claire." },
      { nom: 'Refuser et la laisser là', issue: "« Alors elle vous boira aussi. » La voix ne dit plus rien." },
    ],
  },
};

const fort: Record<string, DefScene> = {
  deserteur: {
    n: 'Cellier aux tonneaux',
    ou: 'seuil',
    t: "Des tonneaux, des jambons pendus, une trappe à grain. Derrière la dernière rangée, un garçon en gambison gris, seize ans peut-être, serre un baluchon. Il a retiré son brassard. Il lève les mains avant que vous ayez dit un mot.",
    sujets: [
      { q: '« Qui es-tu ? »', r: "« Josse. Engagé à la moisson, pour la soupe. Je n'ai rançonné personne, moi, je porte l'eau aux postes. J'attendais la nuit pour filer par la trappe. »" },
      { q: '« Que sais-tu du fort ? »', r: "« Les relèves, les portes, les mots de passe : c'est moi qui porte l'eau aux rondes. Je vous dis tout si vous me laissez partir. Si vous me renvoyez là-haut, ils me pendent. »" },
      { q: 'Dit-il vrai ?', test: 'Perspicacité', dd: 13, r: "Presque. Il a tenu la corde, au col, le jour où ils ont pendu un marchand qui ne payait pas. Il n'a pas porté que de l'eau, et ça l'empêche de dormir.", rate: "Il a peur, c'est tout ce que vous voyez." },
    ],
    choix: [
      { nom: 'Le laisser filer', issue: "Il vous dessine les rondes et les portes dans la farine d'un sac crevé, vite, puis disparaît par la trappe à grain.", suites: [{ quoi: 'plan' }, { quoi: 'echo', ou: 'sortie', t: "Au pied du col, un garçon sans brassard attend avec les marchands. Il leur a tout raconté, la corde aussi. On le garde sous clef en attendant de savoir quoi faire de lui. Il vous regarde passer." }] },
      { nom: "L'attacher ici pour le livrer aux marchands", issue: "Il se laisse faire. « Ils me pendront aussi, en bas. »", suites: [{ quoi: 'echo', ou: 'sortie', or: 1, t: "En repartant, vous le reprenez au cellier. Les marchands paient une prime pour chaque Gris ramené vivant : {or} po. Le garçon ne dit pas un mot quand on l'emmène." }] },
      { nom: 'Le renvoyer à son poste, pour vous couvrir', issue: "Il remet son brassard, blême. Il vous laisse la clef des portes qu'il a à la ceinture et repart avec ses seaux : il dira aux rondes que tout est calme de ce côté. Plus aucune patrouille ne viendra vous chercher.", suites: [{ quoi: 'clef' }, { quoi: 'paix' }, { quoi: 'echo', ou: 'sortie', t: "Josse n'est pas au pied du col. Personne ne l'a vu sortir du fort, ni par la poterne, ni par la trappe." }] },
    ],
  },
  infirmerie: {
    n: 'Infirmerie',
    t: "Quatre paillasses, une odeur de vinaigre. Un seul lit est occupé : un Gris à la barbe grise, la jambe éclissée, fiévreux. Près de lui, une femme en tablier taché, une chaîne à la cheville, lève un scalpel, puis le repose. « Si vous êtes venus l'achever, attendez au moins que j'aie fini le pansement. »",
    sujets: [
      { q: '« Qui êtes-vous ? »', r: "« Maheut, barbière. Ils m'ont prise au col avec ma mule et mes fioles, et ils m'ont mis cette chaîne. Je soigne qui on m'amène, c'est le métier. »" },
      { q: '« Qui est le blessé ? »', r: "« Leur sergent d'armes. La bête lui a brisé la jambe le jour où on l'a enchaînée. » Le sergent ouvre un œil : « Elle dit vrai. Laissez-la partir. Laissez-moi la vie, et je vous dis ce que cette bête ne supporte pas. »" },
      { q: 'Fouiller ses affaires', test: 'Médecine ou Investigation', dd: 12, r: "Deux potions de soins, cachées sous la charpie : elle les gardait pour le jour où elle pourrait fuir. Elle vous voit les trouver et ne dit rien.", rate: 'Des onguents et de la charpie. Rien qui vous serve.' },
    ],
    choix: [
      { nom: 'Achever le sergent et libérer Maheut', issue: "Maheut détourne la tête pendant que vous le faites. Vous brisez sa chaîne ; elle prend son baluchon sans un mot et vous attendra à la barbacane.", suites: [{ quoi: 'echo', ou: 'sortie', t: "Maheut retrouve sa mule au pied du col. Elle vous soigne, parce que c'est le métier : chacun récupère tous ses points de vie. Elle ne vous dit pas au revoir. Sans son sergent, la Compagnie ne se reformera pas." }] },
      { nom: 'Épargner le sergent contre ce qu’il sait, et libérer Maheut', issue: "Le sergent parle, les dents serrées : il a vu la bête de près. Vous brisez la chaîne de Maheut ; elle refait le pansement avant de partir et vous attendra à la barbacane.", suites: [{ quoi: 'savoir', cle: 'boss', degats: 'froid' }, { quoi: 'echo', ou: 'sortie', t: "Maheut retrouve sa mule au pied du col et vous soigne tous, sans compter : chacun récupère tous ses points de vie. Là-haut, le sergent vit. Les marchands l'apprennent et font la grimace : un homme comme lui rassemble vite une bande." }] },
      { nom: 'Les laisser comme ils sont', issue: "Maheut vous regarde partir, la chaîne à la cheville. Elle vous glisse quand même deux fioles : « Pour que vous n'ayez pas à revenir. » Notez deux potions de soins." },
    ],
  },
  chenil: {
    n: 'Chenil',
    t: "Six cages basses. Cinq sont vides. Dans la dernière, une chienne de guerre efflanquée gronde sans conviction, couchée sur trois chiots. Une gamelle retournée, pas d'eau. Au mur, un sifflet d'os pend à un clou.",
    sujets: [
      { q: 'Approcher la chienne', test: 'Dressage ou Survie', dd: 12, r: "On l'a dressée à mordre sur un coup de sifflet, et battue pour ça. Elle n'attaquera pas tant qu'on ne touche pas aux petits.", rate: 'Elle gronde dès que vous approchez. Impossible de dire ce qu’elle fera.' },
      { q: 'Regarder le sifflet', r: "Un sifflet de maître-chien, deux encoches : une longue, une brève. La chienne se tasse dès que vous le touchez." },
      { q: 'Regarder les cages vides', r: 'Des touffes de poil, des chaînes décrochées. Les autres chiens sont morts ou vendus. Leur maître, lui, est de garde là-haut, près de la bête.' },
    ],
    choix: [
      { nom: 'Ouvrir la cage et lui laisser à boire', issue: "Elle boit longtemps. Puis elle flaire l'air, passe entre vos jambes et file dans le couloir, vers le haut du fort. Elle sait où elle va.", suites: [{ quoi: 'echo', ou: 'coeur', effet: 'allie', t: "Dans la cour, un Gris est à terre, la gorge ouverte, un sifflet d'os à la main. La chienne est arrivée avant vous. Elle n'est plus là." }] },
      { nom: "L'abattre : c'est une bête de guerre", issue: 'Elle ne recule pas. Les chiots, eux, ne comprennent pas.', suites: [{ quoi: 'echo', ou: 'sortie', or: 1, t: "Trois chiots de guerre : un marchand du col vous en donne {or} po, sans demander d'où ils viennent." }] },
      { nom: 'La laisser enfermée', issue: 'Vous refermez la porte sur ses grondements.' },
    ],
  },
};

const tour: Record<string, DefScene> = {
  majordome: {
    n: 'Office du majordome',
    ou: 'seuil',
    t: "Une petite pièce cirée : un plateau d'argent, une sonnette, des gants blancs alignés. Un automate en livrée, une roue voilée, vous fait la révérence en grinçant. « Maître Orlende ne reçoit pas. Maître Orlende ne reçoit plus depuis mille quatre-vingt-quinze jours. Ces messieurs-dames désirent-ils que j'annonce quelque chose ? »",
    sujets: [
      { q: '« Où est ton maître ? »', r: "« Maître Orlende est monté au grand laboratoire le premier soir de l'hiver. Il m'a dit : “Prosper, je descends dîner.” Le dîner est servi. Je le réchauffe chaque soir. »" },
      { q: '« Que sais-tu de la tour ? »', r: "« Je connais chaque porte et chaque marche. Je ne puis les dire qu'aux invités. Ces messieurs-dames ne figurent pas au registre. Seul Maître Orlende peut les y inscrire. »" },
      { q: 'Feuilleter le registre des invités', test: 'Arcanes ou Investigation', dd: 13, r: "La dernière page est de la main d'Orlende : « Si je ne redescends pas, Prosper doit être arrêté. Il ne saura pas le faire seul. Le mot est : repos. »", rate: 'Des noms, des dates, une écriture soignée. Rien de plus récent que trois hivers.' },
    ],
    choix: [
      { nom: 'Lui dire que son maître est mort', issue: "Prosper reste immobile un long moment. « Alors le dîner n'est plus requis. » Il pose son plateau. « Je puis donc recevoir. » Il vous dit les portes et les marches, d'une voix égale.", suites: [{ quoi: 'plan' }, { quoi: 'echo', ou: 'sortie', t: "Dans le vestibule, Prosper a décroché les manteaux et les a pliés. Il se tient près de la porte, le plateau vide. Il ne vous demande pas qui il doit annoncer." }] },
      { nom: "Signer le registre au nom d'Orlende", issue: "« Ces messieurs-dames sont attendus. » Prosper vous remet un passe, puis tire le cordon : à chaque étage, une cloche annonce des invités. Tout ce qui écoute dans la tour sait que vous montez. Le risque de patrouille pendant un repos monte d'un cran.", suites: [{ quoi: 'clef' }, { quoi: 'alerte' }] },
      { nom: 'Dire le mot : « repos »', apres: 2, issue: "Prosper s'incline. « Bien. » Il s'assoit pour la première fois, plie ses gants, et ses yeux s'éteignent. Dans sa main ouverte, la clef de la cave du maître : vous y trouvez {or} po.", suites: [{ quoi: 'or', k: 1.5 }] },
    ],
  },
  bocaux: {
    n: 'Salle des bocaux',
    t: "Des étagères de bocaux, du sol au plafond. La plupart sont troubles. Dans le plus grand, une créature pas plus haute qu'une main, ailée, grise, frappe au verre de ses deux poings. Sur l'étiquette : « Familier, sujet 7. Ne pas ouvrir avant mon retour. »",
    sujets: [
      { q: "L'écouter à travers le verre", r: "« Trois hivers ! Trois hivers dans le vinaigre ! Sortez-moi de là et je vous dis ce qu'il a mis dans son chaudron, le vieux fou. J'y étais. J'ai tenu la louche. »" },
      { q: 'Regarder les autres bocaux', r: "Sujets 1 à 6. Aucun ne bouge plus. Le sujet 4 a rayé le verre de l'intérieur, longtemps." },
      { q: "Lire le cahier posé sur l'étagère", test: 'Arcanes', dd: 14, r: "« Sujet 7 : docile, menteur, rancunier. Lié à la tour : libéré, il préviendra ce qu'il sert. Il ne me sert plus, moi. »", rate: "Des pages de mesures et de dosages. Vous n'y trouvez rien d'utile." },
    ],
    choix: [
      { nom: 'Ouvrir le bocal', issue: "La créature jaillit, s'ébroue, et tient parole en deux mots : « Le froid. Idiots. » Puis elle file par le conduit de cheminée, vers le haut.", suites: [{ quoi: 'savoir', cle: 'boss', degats: 'froid' }, { quoi: 'echo', ou: 'coeur', effet: 'renfort', t: "Perchée tout en haut du grand laboratoire, une petite chose grise vous montre du doigt et piaille. Elle est montée par les conduits, et elle a réveillé ce qui dormait encore." }] },
      { nom: 'Emporter le bocal fermé', issue: "Il pèse son poids, et il ne se tait pas : tout ce qui a des oreilles dans la tour saura où vous êtes. Le risque de patrouille pendant un repos monte d'un cran.", suites: [{ quoi: 'alerte' }, { quoi: 'echo', ou: 'sortie', or: 2, t: "À la guilde, un sujet d'Orlende vivant et bavard vaut cher : {or} po. Derrière le verre, la créature vous regarde compter." }] },
      { nom: 'Le laisser dans son bocal', issue: "Il vous insulte jusqu'à ce que la porte se referme." },
    ],
  },
  miroirs: {
    n: 'Chambre aux miroirs',
    ou: 'fond',
    t: "Des miroirs en pied tout autour de la pièce, tous voilés d'un drap, sauf un. Dans celui-là, un vieil homme en robe de chambre est assis, de dos, et écrit. Il n'y a personne devant le miroir. Il se retourne. « Ah. Enfin quelqu'un qui tient debout. »",
    sujets: [
      { q: '« Qui êtes-vous ? »', r: "« Orlende. Ce qu'il en reste. Je me suis mis de côté avant de monter, par prudence. L'autre, celui de chair, est là-haut depuis trois hivers, et il y est toujours un peu. »" },
      { q: '« Que voulez-vous ? »', r: "« Que vous éteigniez cela, là-haut. Et ensuite, que vous brisiez ce miroir. Je ne veux pas rester la seule chose de moi qui pense. »" },
      { q: 'Soulever les draps des autres miroirs', test: 'Arcanes ou Perception', dd: 13, r: "Derrière chaque drap, le même homme, plus jeune, plus dur. Il s'est mis de côté à d'autres âges. Celui qui vous parle est le seul qui regrette.", rate: 'Vous soulevez un drap : votre reflet, rien de plus.' },
    ],
    choix: [
      { nom: 'Briser le miroir tout de suite', issue: "« Pas encore, je… » Le verre tombe en pluie. Parmi les éclats, une bague qu'aucun reflet ne portait : elle vaut {or} po.", suites: [{ quoi: 'or', k: 1 }] },
      { nom: 'Promettre de revenir le briser ensuite', issue: "« Alors écoutez. » Il vous dit ce que craint ce qui bout là-haut, et vous montre où il rangeait son passe.", suites: [{ quoi: 'savoir', cle: 'boss', degats: 'froid' }, { quoi: 'clef' }, { quoi: 'echo', ou: 'sortie', t: "En redescendant, vous repassez devant la chambre aux miroirs. Le vieil homme attend, debout, les mains dans le dos. À vous de dire si vous tenez parole." }] },
      { nom: 'Dévoiler tous les miroirs et les interroger', apres: 2, issue: "Ils se retournent tous. Ils ne sont pas d'accord entre eux et parlent en même temps. De ce vacarme, vous tirez le tracé des étages. L'un d'eux, le plus jeune, vous regarde partir avec trop d'attention.", suites: [{ quoi: 'plan' }, { quoi: 'echo', ou: 'coeur', effet: 'renfort', t: "Au grand laboratoire, une plaque d'acier poli est tournée vers la porte. Un visage jeune et dur s'y reflète, qui n'est celui d'aucun de vous. D'un miroir à l'autre, il est arrivé avant vous, et il a réveillé ce qui dormait encore." }] },
    ],
  },
};

const crypte: Record<string, DefScene> = {
  veilleur: {
    n: 'Cellule du frère resté assis',
    t: "Une cellule funéraire, plus soignée que les autres. Sur la dalle, un Veilleur en armure est assis, l'épée sur les genoux. Il ne s'est pas levé avec les autres. Il vous regarde entrer, et sa voix vient de très loin. « La cloche m'appelle. Je ne lui réponds pas. Combien de temps encore, je ne sais pas. »",
    sujets: [
      { q: '« Pourquoi résistes-tu ? »', r: "« J'ai prêté serment de garder l'abbaye, pas de la vider. Les autres ont oublié la seconde moitié. »" },
      { q: '« Que veux-tu ? »', r: "« Qu'on m'ôte mon épée et qu'on scelle ma dalle avant que je cède. Ou qu'on me laisse descendre avec vous, tant que je tiens. Je ne promets pas de tenir. »" },
      { q: 'Examiner la dalle et ses sceaux', test: 'Religion ou Histoire', dd: 13, r: "Le sceau est intact. Refermée selon le rite, la dalle le gardera en repos, cloche ou non. Vous connaissez assez le rite pour le dire.", rate: "Des sceaux de cire noire, une langue d'église que vous lisez mal." },
    ],
    choix: [
      { nom: 'Sceller sa dalle', issue: "Il s'allonge de lui-même et croise les mains. « Merci. » Il vous laisse son épée : le pommeau seul vaut {or} po.", suites: [{ quoi: 'or', k: 1 }] },
      { nom: 'Le laisser descendre avec vous', issue: "Il se lève dans un bruit de fer. « Je ne marche pas à vos côtés : je connais des passages où vous ne tiendriez pas. Je serai en bas avant vous, si je tiens. »", suites: [{ quoi: 'echo', ou: 'coeur', effet: 'allie', t: "Un Veilleur sort du rang et marche droit sur la butte d'os. Il frappe avant que la cloche ait fini de sonner, et ce qu'il abat ne se relèvera pas." }, { quoi: 'echo', ou: 'sortie', t: "Il ne remonte pas. À la dernière marche, il s'arrête, pose son épée, et s'assoit là où il tombera." }] },
      { nom: "Le détruire tant qu'il ne se défend pas", issue: 'Il ne lève pas son épée.', suites: [{ quoi: 'echo', ou: 'sortie', t: "L'abbé compte ses Veilleurs revenus dans leurs niches. Il en manque un. Il vous demande lequel, et comment." }] },
    ],
  },
  novice: {
    n: 'Sacristie basse',
    ou: 'seuil',
    t: "Une sacristie voûtée : des chasubles, des burettes, un coffre à vases sacrés forcé au pied-de-biche. Un garçon en robe de novice est recroquevillé derrière la porte, une besace pleine contre lui. Il se signe en vous voyant, à l'envers.",
    sujets: [
      { q: '« Que fais-tu ici ? »', r: "« L'abbé m'a envoyé sauver les vases avant que… avant ça. Je me suis perdu. » Il serre la besace." },
      { q: 'Regarder ce que contient la besace', test: 'Perspicacité ou Investigation', dd: 12, r: "Les vases y sont, et aussi des ex-voto d'or, les bagues des gisants et le tronc des pauvres. Ce n'est pas l'abbé qui l'envoie. Il comptait ne jamais remonter par la nef.", rate: "Il jure que ce sont les vases de l'abbé, et rien d'autre. Il pleure presque." },
      { q: '« Pourquoi as-tu peur de nous ? »', r: "« Ma sœur est à l'hospice de Sombreval. L'abbé a fermé l'hospice pour payer… pour vous payer, vous. Il faut bien que quelqu'un la sorte de là. »" },
    ],
    choix: [
      { nom: 'Le laisser filer avec la besace', issue: "Il vous montre le passage des sacristains, celui qu'il comptait prendre, et tout ce qu'il a vu en venant.", suites: [{ quoi: 'plan' }, { quoi: 'echo', ou: 'sortie', t: "L'abbé vous paie, puis demande si vous avez croisé un novice. Les vases manquent. Il vous regarde plus longtemps qu'il ne faudrait." }] },
      { nom: "Reprendre la besace pour l'abbé", issue: 'Il la lâche sans se battre et reste assis par terre.', suites: [{ quoi: 'echo', ou: 'sortie', or: 1, t: "L'abbé retrouve ses vases et vous bénit. Il vous remet {or} po pour votre honnêteté. L'hospice, lui, reste fermé." }] },
      { nom: 'Garder la besace pour vous', issue: "Il ne se bat pas. Il vous regarde faire. La besace vaut {or} po.", suites: [{ quoi: 'or', k: 2 }, { quoi: 'echo', ou: 'sortie', t: "L'abbé vous paie, puis demande si vous avez croisé un novice. Vous dites que non. Sur le parvis, un garçon en robe vous regarde passer sans rien dire." }] },
      { nom: "Partager : les vases à l'abbé, le reste au garçon", issue: "Il n'en revient pas. Il vide la besace sur la dalle et fait deux tas, en se trompant en votre faveur.", suites: [{ quoi: 'echo', ou: 'sortie', t: "L'abbé retrouve ses vases et n'en demande pas davantage. L'hiver suivant, on vous dira que l'hospice de Sombreval a rouvert, on ne sait avec quel argent." }] },
    ],
  },
  sonneur: {
    n: 'Chambre du sonneur',
    ou: 'fond',
    t: "Une corde descend par un trou de la voûte et se balance seule. À son pied, un squelette en froc est agenouillé, les mains sur la corde, et ne la lâche pas. Sa mâchoire remue. Si l'on se tait, on entend : « Encore un coup. Encore un. Tant que je sonne, elle ne les prend pas tous. »",
    sujets: [
      { q: '« Qui es-tu ? »', r: "« Le sonneur. Je sonne le repos. Elle sonne le lever. Nous sonnons l'un contre l'autre depuis l'équinoxe, et je fatigue. »" },
      { q: '« Que se passe-t-il si tu lâches ? »', r: "« Ceux qui dorment encore se lèveront. Mais je vous dirai par où elle craque, la butte, et je pourrai enfin poser mes mains. »" },
      { q: 'Examiner la corde', test: 'Religion ou Arcanes', dd: 14, r: "Sonnée par un mort, la cloche retient à peine ceux qui dorment encore. Sonnée une heure par des vivants, elle porterait plus loin : certains de ceux qui se sont levés se recoucheraient. Il ne le demandera pas. Il ne sait plus qu'on peut demander.", rate: 'La corde est glacée. Vous ne voyez pas ce qui la fait tenir.' },
    ],
    choix: [
      { nom: 'Lui dire de lâcher', issue: "Ses mains s'ouvrent. « Les os se brisent mieux qu'ils ne se coupent. Frappez la base. » Il s'affaisse. Très loin, des dalles raclent.", suites: [{ quoi: 'savoir', cle: 'boss', degats: 'contondant' }, { quoi: 'echo', ou: 'coeur', effet: 'renfort', t: "Autour de la butte, des niches que vous aviez vues pleines sont vides. Ceux qui dormaient encore se sont levés." }] },
      { nom: 'Prendre la corde une heure à sa place', apres: 2, issue: "Une heure, à tour de rôle. Vos épaules brûlent. Quand vous lâchez, le silence tient. Le sonneur pose ses mains à plat sur ses genoux. « Frappez la base. Les os se brisent mieux qu'ils ne se coupent. Et merci. »", suites: [{ quoi: 'savoir', cle: 'boss', degats: 'contondant' }, { quoi: 'echo', ou: 'coeur', effet: 'allie', t: "Autour de la butte, une niche que la cloche d'en bas avait vidée est de nouveau pleine. Le repos que vous avez sonné a porté jusqu'ici." }] },
      { nom: 'Le laisser sonner', issue: 'Vous refermez la porte. La cloche reprend, un coup après l’autre.' },
    ],
  },
};

const temple: Record<string, DefScene> = {
  fresque: {
    n: 'Salle de la grande fresque',
    lieu: 'seuil',
    t: "Une salle longue et basse, sans autre meuble que des bancs de pierre. Tout le mur du fond est une fresque, grande comme une façade : des elfes, un chêne immense, une silhouette de bois. La moisissure en a mangé des pans entiers, mais ici, pour la première fois depuis l'entrée, rien ne bouge.",
    sujets: [
      { q: 'Regarder la fresque', r: "Elle se lit de gauche à droite, en quatre scènes. Des elfes cueillent quelque chose dans des salles où des racines sortent de terre. Ils le portent en procession, vers le bas. Ils s'agenouillent devant un autel, au pied d'un chêne sculpté. Dans la dernière scène, une silhouette de bois marche parmi des arbres en feuilles. La moisissure a mangé la moitié des détails." },
      { q: 'Reconstituer ce que raconte la fresque', test: 'Histoire ou Investigation', dd: 12, r: "Ce que les elfes cueillent, ce sont les parties d'un corps : un visage, des mains, d'autres encore. Elles poussent dans le temple, là où les racines du chêne affleurent. Ils les déposent toutes sur l'autel creux, au pied du chêne sculpté : le berceau. Puis chacun pose devant le berceau quelque chose à lui. Alors, sur la fresque, un souffle descend des branches, les racines de l'autel se referment sur les parties, et l'être de bois se lève : le Cœur de Mir. Dans la dernière scène, là où il marche, la forêt entière est en feuilles.", rate: "On fabriquait ici quelque chose, par morceaux, et on le portait plus bas, devant un arbre. Le reste est trop abîmé pour en dire plus." },
      { q: 'Reconnaître le chêne', test: 'Religion', dd: 16, r: "Ce n'est pas un arbre, c'est un dieu : Rillifane Rallathil, le Seigneur des Feuilles, que les elfes des bois figurent comme un chêne dont les racines touchent toutes les forêts du monde. Ce temple est bâti sur l'une d'elles. Il n'y descend pas en personne, et il n'y est jamais descendu : il y agit par la sève. Ce qui vous pèse sur la nuque depuis l'entrée, c'est son attention, et il sait ce qui est arrivé à son dernier Cœur.", rate: 'Un chêne sacré, sans doute. Les elfes en ont beaucoup.' },
    ],
    choix: [],
  },
  sapeur: {
    n: 'Réserve aux huiles',
    t: "Des jarres d'huile de lampe scellées à la cire, rangées dans des niches. Un soldat de l'armée est assis par terre au milieu, très jeune, un tonnelet sur les genoux et une mèche lente à la main. Il ne l'a pas allumée. Son briquet est posé devant lui.",
    sujets: [
      { q: '« Que fais-tu ici ? »', r: "« Sapeur Odon, troisième compagnie. On est entrés à huit, avec l'ordre de brûler tout ce qui est encore vert là-dessous. Je suis le dernier. Le tonnelet, c'est du feu grégeois. »" },
      { q: "« Pourquoi n'as-tu pas allumé ? »", r: "« J'en ai vu une, de ces choses vertes. Elle était tiède. Je n'avais rien vu de vert depuis l'automne. » Il regarde son briquet. « Mais j'ai un ordre. Si je remonte sans avoir rien brûlé, c'est le conseil de guerre. »" },
      { q: 'Ce qu’il ne dit pas', test: 'Perspicacité', dd: 13, r: "Il finit par le lâcher, sans vous regarder. À l'entrée, sa compagnie a tiré sur des elfes qui descendaient. Six. Ils portaient des outres et des paniers, pas d'armes. « Le sergent a dit que c'était pareil. »", rate: "Il a peur, et il a honte de quelque chose. Il ne dira pas de quoi." },
      { q: 'Examiner le tonnelet', test: 'Investigation ou Arcanes', dd: 12, r: "Assez de feu pour une salle entière. Jeté sur la moisissure, il la brûlerait aussi bien qu'il brûlerait le reste.", rate: 'Un tonnelet cerclé de fer, scellé à la poix. Vous préférez ne pas y toucher.' },
    ],
    choix: [
      { nom: 'Prendre le tonnelet, et le laisser remonter les mains vides', issue: "Odon vous le tend à deux mains. « Alors c'est vous qui l'avez, plus moi. Dites que je suis mort avec les autres. » Il remonte par où il est venu, et il ne s'arrêtera pas au cordon. Vous portez maintenant de quoi brûler une salle.", suites: [{ quoi: 'echo', ou: 'coeur', effet: 'allie', t: "Vous lancez le tonnelet d'Odon avant que la souillure n'ait bougé. Ce qui grouillait au pied du berceau brûle d'un seul coup." }, { quoi: 'echo', ou: 'sortie', t: "Au cordon, on compte huit morts à la troisième compagnie. Personne ne cherche le sapeur Odon." }] },
      { nom: 'Lui faire dire, là-haut, que tout a brûlé', issue: "Odon vide son tonnelet dans une rigole, loin de tout ce qui pousse, et y met le feu : il lui faut une fumée à montrer, et des mains noires. Il vous laisse le croquis que sa compagnie avait dressé du temple, puis remonte faire son rapport. La fumée court dans les galeries : le risque de patrouille pendant un repos monte d'un cran.", suites: [{ quoi: 'plan' }, { quoi: 'alerte' }, { quoi: 'echo', ou: 'sortie', t: "Au cordon, le sapeur Odon a fait son rapport : tout ce qui était vert a brûlé. Son lieutenant l'a cru. Pour l'instant, l'armée pense que vous n'avez fait que nettoyer." }] },
      { nom: 'Le laisser seul avec son ordre', issue: "Vous refermez la porte sur lui. Vous n'avez pas fait cent pas qu'elle se rouvre derrière vous : des bottes, un tonnelet qui cogne contre un mur, et un pas qui s'éloigne vers les salles que vous n'avez pas encore vues.", suites: [{ quoi: 'perte' }, { quoi: 'echo', ou: 'sortie', t: "Au cordon, le sapeur Odon est rentré seul, les mains noires. Il a fait ce qu'on lui avait ordonné, autant qu'il a pu." }] },
    ],
  },
  pillard: {
    n: 'Niche des ex-voto',
    ou: 'seuil',
    t: "Des centaines de petites figures de bronze sont clouées aux murs : des mains, des yeux, des enfants. Un homme en cuir de maraude est assis dessous, un sac ouvert entre les jambes. Son bras gauche est blanc de moisissure jusqu'au coude, et la moisissure monte.",
    sujets: [
      { q: '« Qui es-tu ? »', r: "« Bertil. J'étais avec Garin. J'ai touché un de ces machins pâles à main nue, et ils m'ont laissé là avec ma part. » Il pousse le sac du pied. « Elle est à qui me sort d'ici. »" },
      { q: 'Examiner son bras', test: 'Médecine ou Nature', dd: 13, r: "La moisissure n'a pas passé le coude. Tranché maintenant, au-dessus, le bras emporte le mal. Dans une heure, il n'y aura plus rien à trancher : il sera comme les autres.", rate: "Vous n'avez jamais rien vu de pareil. Vous ne savez pas si cela s'arrête." },
      { q: 'Regarder dans le sac', r: "Des bronzes arrachés au mur, par dizaines. Les clous y sont encore." },
    ],
    choix: [
      { nom: 'Lui trancher le bras, et prendre le sac en paiement', apres: 1, issue: "Il mord sa ceinture. Quand c'est fait, il est gris, mais ses yeux sont clairs. Il vous laisse le sac, {or} po de bronzes, et repart vers la brèche en se tenant aux murs.", suites: [{ quoi: 'or', k: 1 }, { quoi: 'echo', ou: 'sortie', t: "Au cordon, un manchot en cuir de maraude est assis avec les blessés de l'armée. Il lève son moignon pour vous saluer." }] },
      { nom: 'Lui trancher le bras, et lui faire reclouer les bronzes', apres: 1, issue: "Il mord sa ceinture. Ensuite, d'une seule main, il recloue les bronzes un à un pendant que vous tenez la lampe. Quand le dernier est remis, la moisissure du mur a reculé d'une paume. Bertil vous dit ce qui faisait reculer les choses pâles, et repart vers la brèche.", suites: [{ quoi: 'savoir' }, { quoi: 'echo', ou: 'sortie', t: "Au cordon, un manchot en cuir de maraude est assis avec les blessés de l'armée. Il n'a plus de sac. Il vous salue quand même." }] },
      { nom: 'Prendre le sac et le laisser là', issue: "Il ne proteste pas. Il vous regarde partir avec ses {or} po de bronzes, le bras contre lui.", suites: [{ quoi: 'or', k: 1.5 }, { quoi: 'echo', ou: 'sortie', t: "Au cordon, personne n'a vu ressortir un nommé Bertil." }] },
      { nom: "L'achever avant que le mal ne le prenne", issue: "Il ferme les yeux avant vous. « Faites vite. »" },
    ],
  },
  biche: {
    n: 'Tanière sous la racine',
    ou: 'fond',
    t: "Sous une racine, un terrier tapissé de feuilles. Une biche y est couchée, vivante : la première bête vivante que vous voyez dans ce bois. Elle ne fuit pas. Entre ses pattes, un faon ; sur le flanc du faon, une tache blanche grande comme une paume.",
    sujets: [
      { q: 'Approcher la biche', test: 'Dressage ou Survie', dd: 12, r: "Elle vous laisse venir. Elle n'a plus la force de fuir, et elle lèche la tache sans arrêt : c'est ce qui l'empêche de s'étendre, et c'est ce qui l'épuise.", rate: 'Elle se dresse entre vous et le petit, tremblante.' },
      { q: 'Examiner la tache', test: 'Médecine ou Nature', dd: 13, r: "La souillure, à son début. Une lame rougie au feu l'arrêterait, au prix d'une brûlure profonde. Un sort ou une potion de soins la refermerait sans douleur.", rate: 'Une moisissure, comme partout ici. Vous ne savez pas si elle est profonde.' },
      { q: 'Regarder le terrier', r: "Les feuilles de la litière sont vertes, et fraîches. Elle les a cueillies quelque part dans le temple." },
    ],
    choix: [
      { nom: 'Soigner le faon : un sort ou une potion de soins', issue: "Dépensez le sort ou la potion. La tache pâlit et tombe comme une croûte. La biche se lève, vous regarde, et sort du terrier : elle marche devant vous jusqu'au prochain carrefour, et vous voyez par où elle passe.", suites: [{ quoi: 'plan' }, { quoi: 'echo', ou: 'sortie', t: "À la lisière, sous les arbres nus, une biche et son faon vous regardent passer." }] },
      { nom: 'Brûler la tache avec une lame rougie', issue: "Le faon crie. La tache noircit et tombe. La biche ne vous quitte pas des yeux, mais elle ne bouge pas.", suites: [{ quoi: 'echo', ou: 'sortie', t: "À la lisière, sous les arbres nus, une biche et un faon qui boite vous regardent passer." }] },
      { nom: 'Les laisser', issue: 'Vous reculez. La biche se remet à lécher.' },
    ],
  },
};

export const SCENES: Record<string, Record<string, DefScene>> = { saline, fort, tour, crypte, temple };

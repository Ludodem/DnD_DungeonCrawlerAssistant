import { DEFS, themeDe } from '../contenu';
import { bilan } from '../moteur/bilan';
import { DIFF } from '../moteur/echelle';
import { nbSalles, nomEtage } from '../moteur/generation';
import { piecesDuRite } from '../moteur/partie';
import { resume, statistiques } from '../moteur/stats';
import type { Partie, Salle } from '../moteur/types';
import { typographier } from './typo';

/*
 * Le compte rendu d'une partie : une page à garder, lisible sans l'outil, qui raconte ce que le groupe a vu et
 * fait. Elle ne montre que les salles visitées : un donjon quitté en route ne livre pas le reste. La partie
 * entière y est jointe, invisible, pour qu'on puisse un jour la rouvrir.
 */

const esc = (t: string): string => typographier(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const maj = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const fr = (x: number): string => x.toLocaleString('fr-FR');
const LONGUEURS: Record<string, string> = { court: 'courte', moyen: 'moyenne', long: 'longue', expedition: 'expédition' };

/** Un nom de fichier sans caractère qui gêne : lettres sans accent, chiffres, espaces, points, tirets. Certains navigateurs refusent le reste. */
export const nomDuFichier = (p: Partie, date: string): string =>
  `${themeDe(p).titre} ${date}`
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9 ._-]/g, '')
    .replace(/\s+/g, ' ')
    .trim() + '.html';

/** Ce qui s'est passé dans une salle, une phrase par fait. */
function faits(p: Partie, s: Salle): string[] {
  const theme = themeDe(p);
  const out: string[] = [];
  for (const e of s.echos ?? []) out.push(`<p class="lu">${esc(e)}</p>`);
  for (const c of bilan(p).combats.filter((x) => x.salle === s.id)) {
    const parNom = new Map<string, { n: number; vaincus: number }>();
    for (const m of c.monstres) {
      const x = parNom.get(m.nom) ?? { n: 0, vaincus: 0 };
      x.n++;
      if (m.compte) x.vaincus++;
      parNom.set(m.nom, x);
    }
    const liste = [...parNom].map(([nom, x]) => `${x.n} × ${esc(nom)} (${x.vaincus === x.n ? 'tous vaincus' : `${x.vaincus} vaincu${x.vaincus > 1 ? 's' : ''}`})`).join(', ');
    out.push(`<p><b>Combat${s.combat?.round ? `, ${s.combat.round} round${s.combat.round > 1 ? 's' : ''}` : ''}.</b> ${liste}. ${fr(c.xpVaincus)} XP sur ${fr(c.xpRencontres)}.</p>`);
  }
  if (s.piege) {
    const P = theme.pieges[s.piege.id];
    const etat = { question: 'pas encore réglé', vu: 'repéré à temps', declenche: `déclenché${s.piege.degats ? ` : ${s.piege.degats} dégâts` : ''}`, fini: 'franchi' }[s.piege.etape];
    out.push(`<p><b>Piège : ${esc(P?.n ?? 'un piège')}.</b> ${maj(etat)}.</p>`);
  }
  if (s.rencontre) {
    const T = theme[s.rencontre.id];
    out.push(`<p><b>${esc(T.titre)}.</b></p><p class="lu">${esc(T.accroche)}</p>${s.rencontre.issue ? `<p class="lu">${esc(s.rencontre.issue)}</p>` : '<p>La rencontre est restée en suspens.</p>'}`);
  }
  if (s.scene) {
    const D = theme.scenes[s.scene.id];
    if (D) {
      const vus = D.sujets.map((x, i) => (s.scene!.vus[i] ? `<p><b>${esc(x.q)}</b></p><p class="lu">${esc(s.scene!.vus[i] === 'dit' ? x.r : (x.rate ?? ''))}</p>` : '')).join('');
      const choix = s.scene.choix !== undefined ? D.choix[s.scene.choix]?.nom ?? 'Passer son chemin' : null;
      out.push(`${vus}${choix ? `<p><b>Décision : ${esc(choix)}.</b></p><p class="lu">${esc(s.scene.issue ?? '')}</p>` : ''}`);
    }
  }
  if (s.curiosite) {
    const C = theme.curiosites[s.curiosite.effet];
    const texte = s.curiosite.effet === 'abri' ? C.reussite : s.curiosite.issue;
    out.push(texte ? `<p class="lu">${esc(texte)}</p>` : '<p>Une curiosité, que personne n’a examinée.</p>');
  }
  if (s.piece && theme.rite) {
    const nom = maj(theme.rite.pieces[s.piece.i].n);
    out.push(`<p><b>Lieu béni.</b> ${esc(nom)} : ${s.piece.perdue ? 'détruit avant que vous n’arriviez' : s.piece.prise ? 'cueilli' : 'laissé sur place'}.${s.piece.lien === 'dit' ? ` ${esc(theme.rite.lien.r)}` : ''}</p>`);
  }
  if (s.corps && theme.corps) out.push(s.corps.fouille ? `<p class="lu">${esc(theme.corps[s.corps.i].fouille.replace('{or}', String(s.corps.or)))}</p>` : '<p>Un corps, que personne n’a fouillé.</p>');
  if (s.coffre?.ouvert && s.coffre.resultat) out.push(`<p><b>Coffre.</b> ${esc(s.coffre.resultat)}</p>`);
  const trouve = p.butin.filter((o) => o.salle === s.nom).map((o) => esc(o.n));
  if (trouve.length) out.push(`<p><b>Trouvé ici :</b> ${trouve.join(', ')}.</p>`);
  if (s.genre === 'boss' && p.rite) out.push(`<p><b>Le rite.</b></p><p class="lu">${esc(p.rite.texte)}</p>`);
  return out;
}

/** La carte de ce que le groupe a vu, un niveau par dessin : les salles visitées, numérotées dans l'ordre de la visite. */
function cartes(p: Partie): string {
  const vues = p.salles.filter((s) => s.exploree);
  const [cl, ch, g] = [64, 40, 16];
  const cx = (s: Salle) => g + s.x * (cl + g) + cl / 2;
  const cy = (s: Salle) => g + s.y * (ch + g) + ch / 2;
  const etages = [...new Set(vues.map((s) => s.etage ?? 0))].sort((a, b) => a - b);
  return etages
    .map((e) => {
      const ici = vues.filter((s) => (s.etage ?? 0) === e);
      const traits = ici
        .flatMap((a) => Object.values(a.portes).map((porte) => [a, p.salles[porte.vers]] as const))
        .filter(([a, b]) => a.id < b.id && b.exploree && (b.etage ?? 0) === e)
        .map(([a, b]) => `<line x1="${cx(a)}" y1="${cy(a)}" x2="${cx(b)}" y2="${cy(b)}" />`)
        .join('');
      const boites = ici
        .map((s) => `<rect x="${cx(s) - cl / 2}" y="${cy(s) - ch / 2}" width="${cl}" height="${ch}" rx="5" /><text x="${cx(s)}" y="${cy(s) + 4}">${s.ordre}${s.portes.H ? ' ▲' : ''}${s.portes.B ? ' ▼' : ''}</text>`)
        .join('');
      // On cadre sur ce qui a été vu : un niveau à peine entamé ne laisse pas un grand blanc.
      const [x0, y0] = [Math.min(...ici.map((s) => cx(s) - cl / 2)) - g, Math.min(...ici.map((s) => cy(s) - ch / 2)) - g];
      const [l, h] = [Math.max(...ici.map((s) => cx(s) + cl / 2)) + g - x0, Math.max(...ici.map((s) => cy(s) + ch / 2)) + g - y0];
      return `<figure><figcaption>${esc(nomEtage(p, e))}</figcaption><svg viewBox="${x0} ${y0} ${l} ${h}" width="${l}" role="img" aria-label="Carte, ${esc(nomEtage(p, e))}">${traits}${boites}</svg></figure>`;
    })
    .join('');
}

/** La page entière. `date` : le jour de la partie, tel qu'il doit s'afficher. */
export function compteRendu(p: Partie, date: string): string {
  const theme = themeDe(p);
  const c = p.reglages;
  const b = bilan(p);
  const st = statistiques(p);
  const visitees = p.salles.filter((s) => s.exploree).sort((x, y) => (x.ordre ?? 0) - (y.ordre ?? 0));
  const rite = piecesDuRite(p);
  const persos = (p.persos ?? []).map((x) => esc(`${x.nom}${x.joueur ? ` (${x.joueur})` : ''}`)).join(', ');
  const fin = [
    theme.rite ? (p.rite ? `<h3>Le rite</h3><p class="lu">${esc(p.rite.texte)}</p>` : `<p>Le rite n’a pas été accompli${rite.prises.length ? ` (parties réunies : ${rite.prises.map((i) => esc(theme.rite!.pieces[i].n)).join(', ')})` : ''}.</p>`) : '',
    theme.rite ? `<h3>Après votre passage</h3><p class="lu">${esc(theme.rite.dehors[p.rite?.issue ?? 'echec'])}</p>` : '',
    p.echosSortie?.length ? `<h3>En sortant</h3>${p.echosSortie.map((e) => `<p class="lu">${esc(e)}</p>`).join('')}` : '',
  ].join('');
  const tableau = [...st.persos, ...(st.anonyme ? [st.anonyme] : [])]
    .map((x) => `<tr><th>${esc(x.nom)}</th><td>${fr(x.degats)}</td><td>${x.attaques}</td><td>${x.meilleurTour ? fr(x.meilleurTour.total) : '–'}</td><td>${fr(x.subis)}</td><td>${fr(x.soins)}</td><td>${x.ko}</td><td>${x.tues}${x.plusFort ? ` (${esc(x.plusFort.nom)})` : ''}</td></tr>`)
    .join('');
  const connus = Object.entries(p.connu)
    .flatMap(([type, x]) => Object.entries(x).map(([degats, quoi]) => `${esc(DEFS[type]?.nom ?? type)} : ${quoi === 'vul' ? 'point faible' : quoi === 'res' ? 'résiste' : 'insensible'}, ${esc(degats)}`))
    .join(' · ');
  const salles = visitees
    .map((s) => `<section><h3>${s.ordre}. ${esc(s.nom)} <small>${esc(nomEtage(p, s.etage ?? 0))} · ${s.l} × ${s.h} cases</small></h3><p class="lu">${esc(s.texte)}</p>${faits(p, s).join('')}</section>`)
    .join('');
  // La partie entière, pour l'archive. « < » est écrit autrement pour ne jamais fermer la balise.
  const archive = JSON.stringify(p).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(theme.titre)}, ${esc(date)}</title>
<style>
  body { margin: 0 auto; max-width: 46rem; padding: 1.5rem 1rem 4rem; background: #f4ead2; color: #2b1d0f; font: 17px/1.55 Georgia, 'Times New Roman', serif; }
  h1 { font-size: 2rem; margin: 0 0 .2rem; } h2 { margin: 2.2rem 0 .6rem; border-bottom: 2px solid #8a6a3a; padding-bottom: .2rem; } h3 { margin: 1.4rem 0 .3rem; }
  h3 small { font-weight: normal; color: #6b5536; font-size: .8em; }
  .meta { color: #6b5536; } .lu { font-style: italic; border-left: 3px solid #c9a86a; padding-left: .8rem; margin: .5rem 0; }
  section { break-inside: avoid; } table { border-collapse: collapse; width: 100%; font-size: .9em; } th, td { border-bottom: 1px solid #c9a86a; padding: .3rem .4rem; text-align: right; } th:first-child, tr th { text-align: left; }
  figure { margin: .8rem 0; } figcaption { font-weight: bold; } svg { max-width: 100%; height: auto; } svg line { stroke: #8a6a3a; stroke-width: 4; } svg rect { fill: #fff8e6; stroke: #2b1d0f; stroke-width: 1.5; } svg text { text-anchor: middle; font: bold 13px sans-serif; fill: #2b1d0f; }
  pre { white-space: pre-wrap; font: .85em/1.45 ui-monospace, Menlo, Consolas, monospace; background: #fff8e6; padding: .8rem; border: 1px solid #c9a86a; }
</style>
</head>
<body>
<h1>${esc(theme.titre)}</h1>
<p class="meta">${esc(date)} · ${c.n} personnages de niveau ${c.niveau} · ${esc(DIFF[c.difficulte].nom)} · ${LONGUEURS[c.longueur] ?? c.longueur}, ${nbSalles(theme, c.longueur)} salles · graine ${esc(c.graine)}</p>
${persos ? `<p class="meta">${persos}</p>` : ''}
<p class="lu">${esc(theme.intro)}</p>

<h2>Comment cela s'est fini</h2>
<p>${b.sallesExplorees} salles explorées sur ${b.salles}. ${p.gagne ? esc(`${theme.victoire}.`) : 'Le groupe est ressorti avant la fin.'}</p>
${p.gagne ? `<p class="lu">${esc(theme.fin)}</p>` : ''}
${fin}
<p><b>XP des ennemis vaincus :</b> ${fr(b.xpVaincus)}, soit ${fr(Math.floor(b.xpVaincus / c.n))} par personnage (${b.nbVaincus} ennemis sur ${b.nbRencontres} rencontrés).</p>
<p><b>Butin :</b> ${fr(p.or)} po${p.butin.filter((o) => !/^\d+ po$/.test(o.n)).length ? `, ${p.butin.filter((o) => !/^\d+ po$/.test(o.n)).map((o) => esc(o.n)).join(', ')}` : ''}.</p>
${connus ? `<p><b>Ce que le groupe a appris des ennemis :</b> ${connus}.</p>` : ''}

<h2>La carte</h2>
<p class="meta">Les salles visitées, numérotées dans l'ordre de la visite.</p>
${cartes(p)}

<h2>Salle par salle</h2>
${salles}

<h2>Les personnages</h2>
<table><thead><tr><th></th><th>Dégâts</th><th>Attaques</th><th>Max en un tour</th><th>Subis</th><th>Soins</th><th>À 0 PV</th><th>Tués</th></tr></thead><tbody>${tableau}</tbody></table>
<h3>Le détail, tour par tour</h3>
<pre>${esc(resume(p, theme.titre))}</pre>

<script type="application/json" id="partie">${archive}</script>
</body>
</html>
`;
}

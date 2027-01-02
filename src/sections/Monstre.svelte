<script lang="ts">
  import { DEFS } from '../contenu';
  import { couleurPion } from '../lib/couleurs';
  import { CARACS, etatPv, positif, TYPES_DEGATS } from '../lib/format';
  import { agir, noter } from '../lib/partie.svelte';
  import { saisie } from '../lib/saisie.svelte';
  import { attaqueDeBase, caDe, vivant } from '../moteur/combat';
  import { base } from '../moteur/echelle';
  import * as A from '../moteur/partie';
  import { bilingue } from '../moteur/sorts';
  import type { FaitDegats, Monstre, Partie } from '../moteur/types';
  import { valeur } from '../moteur/xp';
  import Lignes from './Lignes.svelte';

  let { p, m }: { p: Partie; m: Monstre } = $props();

  let montant = $state<number | null>(null);
  let type = $state('');
  let attaque = $state<number | null>(null);

  const def = $derived(DEFS[m.type]);
  const etat = $derived(etatPv(m));
  const tpr = $derived(def.tpr ?? 1);
  const aJoue = $derived(m.joue >= tpr);
  const connu = $derived(Object.entries(p.connu[m.type] ?? {}));
  /** Il a de quoi frapper au corps à corps un PJ qui s'éloigne. */
  const frappeDePres = $derived(!!attaqueDeBase(def, p.reglages.niveau, p.reglages.n));

  /** De son dernier tour, ce qui reste utile une fois replié : les signes annonciateurs, et le nom de ce qu'il a fait. */
  const signes = $derived((m.dernier ?? []).filter((l) => l.k === 'sign'));
  const actes = $derived((m.dernier ?? []).flatMap((l) => (l.k === 'atk' || l.k === 'save' ? [l.nom] : l.k === 'move' ? ['déplacement'] : [])));

  const persos = $derived(p.persos ?? []);
  const auteur = $derived(persos.find((x) => x.id === p.choisi));
  // Le type de dégâts proposé d'office est le dernier que ce personnage a infligé : on le change d'un geste s'il le faut.
  $effect(() => {
    type = auteur?.type ?? '';
  });
  /** Les coups qu'il a reçus ce round : ceux du personnage qui agit, puis ceux d'avant, repliés. */
  const lot = $derived(A.coupsDuRound(p, m));
  const clos = $derived(!!A.salleIci(p).combat?.fini);
  /** Pour noter qui un monstre a touché, sous chacune de ses attaques. */
  const touches = (reaction: boolean) =>
    persos.length
      ? { persos, etat: (i: number, pj: string) => A.toucheNotee(p, m, reaction, i, pj), basculer: (i: number, pj: string) => agir((q) => A.pjTouche(q, m.id, reaction, i, pj)), ajuster: (i: number, pj: string, v: number) => agir((q) => A.pjAjuste(q, m.id, reaction, i, pj, v)) }
      : undefined;

  /** `suite` : ces dégâts font partie de la même attaque que les précédents (une zone sur plusieurs ennemis). */
  function infliger(suite = false) {
    if (!positif(montant)) return;
    const v = montant;
    agir((q) => A.degats(q, m.id, v, type, { suite, nom: saisie.nom }));
    montant = null;
  }
  function soigner() {
    if (!positif(montant)) return;
    const v = montant;
    agir((q) => A.soin(q, m.id, v));
    montant = null;
  }
  function toucher() {
    if (!positif(attaque)) return;
    const v = attaque;
    agir((q) => A.touche(q, m.id, v));
  }
</script>

{#snippet ligne(f: FaitDegats)}
  <li class="coup" class:v={f.effet === 'vul'} class:r={f.effet === 'res' || f.effet === 'imm'}>
    <span class="quoi"><b>{f.saisi}</b>{f.type ? ` ${f.type}` : ''}{f.effet === 'vul' ? ` × 2 = ${f.montant}` : f.effet === 'res' ? ` ÷ 2 = ${f.montant}` : f.effet === 'imm' ? ', sans effet' : ''}{f.fatal ? ' · coup fatal' : ''}</span>
    {#if persos.length}
      <select class="de" aria-label="Qui a porté ce coup de {f.saisi}" value={f.pj ?? ''} onchange={(e) => agir((q) => A.attribuerCoup(q, f.id!, e.currentTarget.value || undefined))}>
        <option value="">de personne</option>
        {#each persos as x (x.id)}<option value={x.id}>de {x.nom}</option>{/each}
      </select>
    {/if}
    {#if !clos}<button class="x" type="button" aria-label="Effacer ce coup de {f.saisi}" onclick={() => agir((q) => A.retirerCoup(q, f.id!))}>×</button>{/if}
  </li>
{/snippet}
<!-- Une ligne par coup : ceux du personnage qui agit restent sous la saisie jusqu'à la fin de son tour, les autres se rouvrent jusqu'à la fin du round. -->
{#snippet coups()}
  {#if lot.frais.length}
    <ul class="coups" aria-label="Coups portés à {m.label} pendant ce tour">{#each lot.frais as f (f.id)}{@render ligne(f)}{/each}</ul>
  {/if}
  {#if lot.ranges.length}
    <details class="coups-ranges">
      <summary>Plus tôt dans ce round : {lot.ranges.length} coup{lot.ranges.length > 1 ? 's' : ''} noté{lot.ranges.length > 1 ? 's' : ''}</summary>
      <ul class="coups">{#each lot.ranges as f (f.id)}{@render ligne(f)}{/each}</ul>
    </details>
  {/if}
{/snippet}

<article id="mon-{m.id}" class="mon h{etat[0]}" class:out={!vivant(m)}>
  <header>
    <span class="tok" style="--pion: {couleurPion(m.label)}">{m.label}</span>
    <h4>{def.nom}</h4>
    {#if vivant(m)}<span class="pill ca">CA {caDe(p, m)}</span>{/if}
    <span class="pill">{etat[1]}</span>
  </header>
  {#if connu.length || (m.conc && vivant(m))}
    <div class="chips">
      {#if m.conc && vivant(m)}<span class="chip c">Se concentre : {bilingue(m.conc)}</span>{/if}
      {#each connu as [t, s]}
        <span class="chip" class:v={s === 'vul'} class:r={s !== 'vul'}>{s === 'vul' ? 'Point faible' : s === 'imm' ? 'Insensible' : 'Résiste'} : {t}</span>
      {/each}
    </div>
  {/if}
  {#if p.arbitre}
    <div class="arb">
      Arbitre : {m.pv} / {m.pvMax} PV · CR {valeur(p, m).cr}{def.fixe ? '' : ` · attaque +${base(p.reglages.niveau).atk}`} · résiste {def.res.join(', ') || 'rien'} · faible {def.vul.join(', ') || 'rien'} · insensible {def.imm.join(', ') || 'rien'}
    </div>
  {/if}
  {#if !vivant(m)}
    {#if m.msg}<div class="msg" role="status">{m.msg}</div>{/if}
    {@render coups()}
  {/if}

  {#if vivant(m)}
    <!-- Ce que les personnages lui font : toujours en haut, avec le résultat juste dessous. -->
    <div class="degats">
      <input type="number" inputmode="numeric" min="0" placeholder="Dégâts" aria-label="Dégâts infligés à {m.label}" bind:value={montant} />
      <select aria-label="Type de dégâts" bind:value={type}>
        <option value="">Type</option>
        {#each TYPES_DEGATS as t}<option>{t}</option>{/each}
      </select>
      <button class="btn p" onclick={() => infliger()}>Infliger</button>
    </div>
    {@render coups()}
    {#if m.msg}<div class="msg" role="status">{m.msg}</div>{/if}
    {#if persos.length}
      <div class="row">
        <span class="meta">{auteur ? `Noté pour ${auteur.nom}.` : 'Dégâts notés pour personne.'}</span>
        {#if A.attaqueEnCours(p)}<button class="btn s" onclick={() => infliger(true)}>Même attaque que la précédente</button>{/if}
      </div>
    {/if}
    {#each def.traits ?? [] as trait}
      <p class="trait"><b>En permanence.</b> {trait}</p>
    {/each}

    <!-- Ce qu'il fait : son tour, déplié tant que la table s'en occupe, replié ensuite. -->
    <div class="row">
      <button class="btn grow" class:l={!aJoue} onclick={() => agir((q) => A.tourMonstre(q, m.id))}>{aJoue ? 'Rejouer un tour' : 'Jouer son tour'}</button>
      <span class="meta">{m.enCours ? 'Tour en cours' : tpr > 1 ? `${m.joue} / ${tpr} tours ce round` : aJoue ? 'A joué ce round' : 'Pas encore joué'}</span>
    </div>
    {#if m.dernier && !m.plie}
      <Lignes lignes={m.dernier} touches={touches(false)} />
      {#if m.enCours}
        <button class="btn p" onclick={() => agir((q) => A.validerTour(q, m.id))}>C'est noté : fin de son tour</button>
      {:else if actes.length}
        <button class="btn s" onclick={() => noter((q) => A.plierTour(q, m.id, true))}>Replier</button>
      {/if}
    {:else if m.dernier}
      {#if m.enCours}<button class="btn p" onclick={() => agir((q) => A.validerTour(q, m.id))}>C'est noté : fin de son tour</button>{/if}
      {#if signes.length}<Lignes lignes={signes} />{/if}
      {#if actes.length}
        <div class="row tour-plie">
          <span class="meta">Son tour est noté : {actes.join(', ')}.</span>
          <button class="btn s" onclick={() => noter((q) => A.plierTour(q, m.id, false))}>Revoir</button>
        </div>
      {/if}
    {/if}
    <div class="row">
      <span class="meta">Réaction : {m.reaction ? 'utilisée ce round' : 'disponible'}</span>
      {#if frappeDePres}<button class="btn s" disabled={m.reaction} onclick={() => agir((q) => A.opportunite(q, m.id))}>Attaque d'opportunité</button>{/if}
    </div>
    {#if def.bouclier}
      <div class="row">
        <input class="grow" type="number" inputmode="numeric" placeholder="Jet d'attaque qui le touche" aria-label="Jet d'attaque qui touche {m.label}" bind:value={attaque} />
        <button class="btn s" onclick={toucher}>Il réagit ?</button>
      </div>
    {/if}
    {#if m.reac && !m.plie}
      <div class="lab">Sa réaction</div>
      <Lignes lignes={m.reac} touches={touches(true)} />
    {/if}
    <details>
      <summary>Sauvegardes, options</summary>
      <div class="in">
        <div>
          <div class="lab">Il fait une sauvegarde</div>
          <div class="sv">
            {#each CARACS as [c, nom]}<button class="btn s" onclick={() => agir((q) => A.jetSauvegarde(q, m.id, c))}>{nom}</button>{/each}
          </div>
          {#if m.msg.startsWith('Sauvegarde')}<div class="msg" role="status">{m.msg}</div>{/if}
        </div>
        <input value={m.note} placeholder="Note : à terre, concentré sur lui, marqué…" aria-label="Note sur {m.label}" onchange={(e) => agir((q) => A.noter(q, m.id, e.currentTarget.value))} />
        <div class="row">
          {#if m.conc}<button class="btn s" onclick={() => agir((q) => A.finConcentration(q, m.id))}>Son sort a pris fin</button>{/if}
          <button class="btn s" onclick={() => agir((q) => A.basculerReaction(q, m.id))}>{m.reaction ? 'Lui rendre sa réaction' : 'Il a utilisé sa réaction'}</button>
          <button class="btn s" onclick={soigner}>Soigner du montant saisi</button>
          <button class="btn s d" onclick={() => agir((q) => A.horsCombat(q, m.id))}>Mettre hors de combat</button>
          <button class="btn s" onclick={() => agir((q) => A.retirer(q, m.id))}>Retirer du combat</button>
        </div>
      </div>
    </details>
  {/if}
</article>

<script lang="ts">
  import { couleurPion } from '../lib/couleurs';
  import { agir, noter } from '../lib/partie.svelte';
  import { portraitDe } from '../lib/portraits.svelte';
  import { saisie } from '../lib/saisie.svelte';
  import { actif as quiJoue, ordre, type Combattant } from '../moteur/ordre';
  import * as A from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';

  /* Le bandeau d'ordre de jeu : tous les combattants du plus rapide au plus lent, celui qui joue mis en avant. */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const liste = $derived(ordre(p, salle));
  const actif = $derived(quiJoue(p, salle));
  /** Le personnage désigné, s'il a déjà joué ce round : on peut lui rendre son tour. */
  const dejaJoue = $derived(liste.find((c) => c.genre === 'pj' && c.id === p.choisi && c.joue && c.cle !== actif?.cle));
  let bande = $state<HTMLElement>();
  /* Ce qui dépasse à gauche ou à droite : on estompe le bord correspondant pour montrer qu'on peut faire défiler. */
  let reste = $state({ gauche: false, droite: false });
  function mesurer() {
    if (!bande) return;
    reste = { gauche: bande.scrollLeft > 2, droite: bande.scrollLeft + bande.clientWidth < bande.scrollWidth - 2 };
  }
  $effect(() => {
    void liste.length;
    mesurer();
  });
  /* À la souris, on fait défiler en tirant le rail. Au doigt, le défilement est natif. */
  let tire: { x: number; depart: number; bouge: boolean } | null = null;
  let vientDeTirer = false;
  function tirer(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || !bande) return;
    tire = { x: e.clientX, depart: bande.scrollLeft, bouge: false };
  }
  function suivre(e: PointerEvent) {
    if (!tire || !bande) return;
    if (Math.abs(e.clientX - tire.x) > 5) tire.bouge = true;
    if (tire.bouge) bande.scrollLeft = tire.depart - (e.clientX - tire.x);
  }
  function relacher() {
    vientDeTirer = !!tire?.bouge;
    tire = null;
  }

  // Celui qui joue reste visible dans le bandeau.
  $effect(() => {
    const cle = actif?.cle;
    if (cle && bande) bande.querySelector(`[data-cle="${cle}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  });

  const versFiche = (id: string) => document.getElementById(`mon-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  /** Toucher un médaillon lui donne la main, quel que soit l'ordre proposé. */
  function toucher(c: Combattant) {
    // Le clic qui termine un défilement à la souris ne donne la main à personne.
    if (vientDeTirer) return void (vientDeTirer = false);
    if (c.genre === 'pj') saisie.nom = '';
    noter((q) => A.prendreLaMain(q, c.cle));
    if (c.genre === 'monstre') versFiche(c.id);
  }
  const reaction = (c: Combattant) => agir((q) => (c.genre === 'pj' ? A.reactionPj(q, c.id) : A.basculerReaction(q, c.id)));
  function jouer(c: Combattant) {
    agir((q) => A.tourMonstre(q, c.id));
    versFiche(c.id);
  }
</script>

<svelte:window onresize={mesurer} onpointerup={relacher} onpointermove={suivre} />

<div class="ordre">
  <div class="rail" class:gauche={reste.gauche} class:droite={reste.droite}>
  <ol class="bande" bind:this={bande} aria-label="Ordre de jeu, round {salle.combat?.round}" onscroll={mesurer} onpointerdown={tirer}>
    {#each liste as c (c.cle)}
      {@const portrait = c.genre === 'pj' ? portraitDe(c.nom) : undefined}
      {@const etat = c.cle === actif?.cle ? 'joue maintenant' : c.joue ? 'a déjà joué' : 'à suivre'}
      <li class="medaillon" class:actif={c.cle === actif?.cle} class:joue={c.joue} class:choisi={c.genre === 'pj' && c.id === p.choisi} data-cle={c.cle}>
        <button
          class="face"
          class:pj={c.genre === 'pj'}
          style={c.genre === 'monstre' ? `--pion: ${couleurPion(c.label)}` : undefined}
          aria-label="{c.genre === 'pj' ? c.nom : `${c.label}, ${c.nom}`}, initiative {c.init ?? 'inconnue'}, {etat}"
          aria-pressed={c.genre === 'pj' ? c.id === p.choisi : undefined}
          onclick={() => toucher(c)}
        >
          {#if portrait}<img src={portrait} alt="" />{:else}{c.label}{/if}
        </button>
        <button class="reac" class:vide={!c.reaction} aria-label="Réaction de {c.genre === 'pj' ? c.nom : c.label} : {c.reaction ? 'disponible' : 'utilisée'}" aria-pressed={!c.reaction} onclick={() => reaction(c)}>
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M7 0 2 7h3l-1 5 6-7H7z" /></svg>
        </button>
        <span class="init" class:crit={c.crit} title={c.crit ? '20 naturel' : undefined}>{c.init ?? '?'}</span>
        {#if c.genre === 'pj' && p.etats?.[c.id]?.length}<span class="nb-etats" aria-label="{p.etats[c.id].length} état{p.etats[c.id].length > 1 ? 's' : ''} en cours">{p.etats[c.id].length}</span>{/if}
        <span class="nom">{c.genre === 'pj' ? c.nom : c.label}</span>
      </li>
    {/each}
  </ol>
  </div>
  <div class="row">
    {#if !actif}
      <span class="qui">Tout le monde a joué.</span>
      <button class="btn s p" onclick={() => agir(A.roundSuivant)}>Round suivant</button>
    {:else if actif.genre === 'pj'}
      <span class="qui">Round {salle.combat?.round} · tour de <b>{actif.nom}</b></span>
      <button class="btn s p" onclick={() => agir((q) => A.tourPj(q, actif.id))}>Fin de son tour</button>
    {:else if actif.enCours}
      <span class="qui">Round {salle.combat?.round} · tour de <b>{actif.label}</b>, {actif.nom}</span>
      <button class="btn s p" onclick={() => agir((q) => A.validerTour(q, actif.id))}>Fin de son tour</button>
    {:else}
      <span class="qui">Round {salle.combat?.round} · tour de <b>{actif.label}</b>, {actif.nom}</span>
      <button class="btn s l" onclick={() => jouer(actif)}>Jouer son tour</button>
    {/if}
  </div>
  {#if dejaJoue}
    <div class="row">
      <span class="qui meta">{dejaJoue.nom} a déjà joué ce round.</span>
      <button class="btn s" onclick={() => agir((q) => A.tourPj(q, dejaJoue.id))}>Lui rendre son tour</button>
    </div>
  {/if}
</div>

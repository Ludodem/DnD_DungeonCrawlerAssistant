<script lang="ts">
  import { FIN, INTRO, TITRE } from '../contenu';
  import { metres } from '../lib/format';
  import { agir, annuler, jeu } from '../lib/partie.svelte';
  import { basculerArbitre, revenir, sortir } from '../moteur/partie';
  import type { Partie } from '../moteur/types';
  import Bilan from './Bilan.svelte';
  import Butin from './Butin.svelte';
  import Carte from './Carte.svelte';
  import Combat from './Combat.svelte';
  import Fouille from './Fouille.svelte';
  import Piege from './Piege.svelte';
  import Plan from './Plan.svelte';
  import Rencontre from './Rencontre.svelte';
  import Sorties from './Sorties.svelte';

  let { p }: { p: Partie } = $props();
  const salle = $derived(p.salles[p.ici]);
  let voirButin = $state(false);

  const decors = $derived(new Set(salle.decors.map((d) => d.t)));
  const debutCombat = $derived(!!salle.combat && !salle.combat.fini && salle.combat.round === 1);

  function versBilan() {
    agir(sortir);
    scrollTo(0, 0);
  }
  function versDonjon() {
    agir(revenir);
    scrollTo(0, 0);
  }
</script>

<div class="bar">
  <span class="name">{TITRE}</span>
  <button class="btn s" disabled={!jeu.annulables} onclick={annuler}>Annuler</button>
  {#if p.sorti}
    <button class="btn s" onclick={versDonjon}>Revenir dans le donjon</button>
  {:else}
    <button class="btn s" aria-expanded={voirButin} onclick={() => (voirButin = !voirButin)}>Butin · {p.or} po</button>
    <button class="btn s" aria-pressed={p.arbitre} onclick={() => agir(basculerArbitre)}>Vue arbitre : {p.arbitre ? 'oui' : 'non'}</button>
    <button class="btn s" onclick={versBilan}>Sortir du donjon</button>
  {/if}
</div>

{#if p.sorti}
  <Bilan {p} />
{:else}
  {#if p.annonce}<div class="flash">{p.annonce}</div>{/if}
  {#if voirButin}<Butin {p} />{/if}
  {#if p.gagne}
    <section class="card">
      <h2>La saline est libérée</h2>
      <p class="read">{FIN}</p>
      <div class="row"><button class="btn p" onclick={versBilan}>Sortir du donjon et compter l'XP</button></div>
    </section>
  {/if}

  <section class="card">
    <div class="row">
      <h2 class="pousse">{salle.nom}</h2>
      <span class="meta">{salle.l} × {salle.h} cases, soit {metres(salle.l)} m × {metres(salle.h)} m</span>
    </div>
    {#if salle.genre === 'entree'}<p>{INTRO}</p>{/if}
    <p class="read">{salle.texte}</p>
    <div class="plan"><Plan {p} {salle} /></div>
    <div class="legend">
      <span><i style="background:var(--lamp)"></i>Votre entrée</span>
      <span><i style="background:var(--brine)"></i>Porte</span>
      {#if decors.has('pilier')}<span><i style="background:var(--ink)"></i>Pilier de sel, infranchissable</span>{/if}
      {#if decors.has('eboulis')}<span><i style="background:var(--muted);opacity:.5"></i>Éboulis, terrain difficile</span>{/if}
      {#if decors.has('bassin')}<span><i style="background:var(--brine);opacity:.45"></i>Bassin de saumure, terrain difficile</span>{/if}
      {#if decors.has('wagon')}<span><i style="background:var(--lamp);opacity:.7"></i>Wagonnet, abri partiel</span>{/if}
      {#if debutCombat}<span><i style="background:var(--bad);border-radius:50%"></i>Ennemis, positions de départ</span>{/if}
    </div>
  </section>

  {#if salle.piege && salle.piege.etape !== 'fini'}<Piege {p} {salle} />{/if}
  {#if salle.rencontre && salle.rencontre.etape !== 'combat'}<Rencontre {p} {salle} />{/if}
  {#if salle.combat}<Combat {p} {salle} />{/if}
  {#key salle.id}<Fouille {p} {salle} />{/key}
  <Sorties {p} {salle} />
  <Carte {p} />
{/if}

<script lang="ts">
  import { agir, noter } from '../lib/partie.svelte';
  import * as A from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';

  /* Un repos court : une heure dans la salle, au risque d'être interrompu, voire surpris. */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  let guet = $state<number | null>(null);
  const possible = $derived(!(salle.combat && !salle.combat.fini));
  const risque = $derived(!salle.abri && (p.patrouilles ?? 0) < A.MAX_PATROUILLES);

  function seReposer() {
    const v = typeof guet === 'number' && guet > 0 ? guet : undefined;
    agir((q) => A.repos(q, v));
    guet = null;
  }
</script>

{#if possible}
  <section class="card sec">
    <h3>Repos court</h3>
    <div class="row">
      {#if risque}
        <select class="grow" aria-label="Risque de patrouille pendant le repos" value={A.risqueDuRepos(p)} onchange={(e) => noter((q) => A.reglerRisqueDuRepos(q, Number(e.currentTarget.value)))}>
          {#each [0, 1, 2, 3, 4, 5, 6] as n}<option value={n}>{n === 0 ? 'Aucun risque de patrouille' : `Patrouille : ${n} chance${n > 1 ? 's' : ''} sur 6`}</option>{/each}
        </select>
        <input class="grow" type="number" inputmode="numeric" placeholder="Perception passive du guetteur" aria-label="Perception passive du guetteur" bind:value={guet} />
      {:else}
        <span class="meta pousse">{salle.abri ? "Abri sûr : rien ne peut interrompre ce repos." : "Plus aucune patrouille ne rôde."}</span>
      {/if}
      <button class="btn p" onclick={seReposer}>Se reposer une heure</button>
    </div>
    {#if p.repos}<p class="meta">Repos courts déjà pris : {p.repos}.</p>{/if}
  </section>
{/if}

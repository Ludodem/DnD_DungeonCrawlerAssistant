<script lang="ts">
  import { agir } from '../lib/partie.svelte';
  import { MAX_PATROUILLES, repos } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';

  /* Un repos court : une heure dans la salle, au risque d'être interrompu, voire surpris. */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  let guet = $state<number | null>(null);
  const possible = $derived(!(salle.combat && !salle.combat.fini));
  const risque = $derived((p.patrouilles ?? 0) < MAX_PATROUILLES);

  function seReposer() {
    const v = typeof guet === 'number' && guet > 0 ? guet : undefined;
    agir((q) => repos(q, v));
    guet = null;
  }
</script>

{#if possible}
  <section class="card sec">
    <h3>Repos court</h3>
    <p class="meta">
      Une heure dans cette salle : dés de vie, et tout ce qui revient après un repos court.
      {#if risque}
        Deux fois sur six, une patrouille l'interrompt et le repos est perdu. Si quelqu'un monte la garde, saisissez sa Perception passive : sans guetteur, ou s'il n'entend rien, vous serez surpris.
      {:else}
        Plus aucune patrouille ne rôde : vous pouvez vous reposer tranquilles.
      {/if}
    </p>
    <div class="row">
      {#if risque}<input class="grow" type="number" inputmode="numeric" placeholder="Perception passive du guetteur" aria-label="Perception passive du guetteur" bind:value={guet} />{/if}
      <button class="btn p" onclick={seReposer}>Se reposer une heure</button>
    </div>
    {#if p.repos}<p class="meta">Repos courts déjà pris dans ce donjon : {p.repos}.</p>{/if}
  </section>
{/if}

<script lang="ts">
  import { themeDe } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { fouillerCorps } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';

  /* Un corps dans la salle : la table peut le fouiller, ou le laisser. */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const C = $derived(themeDe(p).corps![salle.corps!.i]);
</script>

<section class="card">
  <h3>Un corps</h3>
  {#if salle.corps!.fouille}
    <p class="read">{C.fouille.replace('{or}', String(salle.corps!.or))}</p>
  {:else}
    <p>Vous pouvez le fouiller, ou le laisser comme il est.</p>
    <button class="btn" onclick={() => agir(fouillerCorps)}>Fouiller le corps</button>
  {/if}
</section>

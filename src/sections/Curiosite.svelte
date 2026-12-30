<script lang="ts">
  import { themeDe } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { curiosite } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';
  import Test from './Test.svelte';

  /* La curiosité d'une salle calme : un test à tenter une fois, sans risque, pour en tirer quelque chose. Un abri n'en demande pas. */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const c = $derived(salle.curiosite!);
  const C = $derived(themeDe(p).curiosites[c.effet]);
</script>

<section class="card">
  {#if c.effet === 'abri'}
    <h3>Un abri sûr</h3>
    <p class="read">{C.reussite}</p>
    <p>Un repos court pris dans cette salle ne peut pas être interrompu par une patrouille.</p>
  {:else if c.etape === 'debut'}
    <h3>À examiner</h3>
    <p>Quelque chose ici mérite qu'on s'y arrête. Un seul essai, sans danger : au pire, vous n'en tirez rien.</p>
    <Test nom={C.test} dd={c.dd} arbitre={p.arbitre}>
      <button class="btn p" onclick={() => agir((q) => curiosite(q, true))}>Réussi</button>
      <button class="btn" onclick={() => agir((q) => curiosite(q, false))}>Raté</button>
    </Test>
  {:else}
    <h3>Examiné</h3>
    <p class="read">{c.issue}</p>
  {/if}
</section>

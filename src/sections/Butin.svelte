<script lang="ts">
  import { positif } from '../lib/format';
  import { agir } from '../lib/partie.svelte';
  import { ajusterOr } from '../moteur/partie';
  import type { Partie } from '../moteur/types';

  let { p }: { p: Partie } = $props();
  let montant = $state<number | null>(null);

  function ajuster(signe: 1 | -1) {
    if (!positif(montant)) return;
    const v = montant * signe;
    agir((q) => ajusterOr(q, v));
    montant = null;
  }
</script>

<section class="card">
  <h3>Butin du groupe : {p.or} po</h3>
  {#if p.butin.length}
    <ul class="loot">
      {#each p.butin as l}
        <li><b>{l.n}</b>{l.t ? ` : ${l.t}` : ''} <span class="meta">({l.salle})</span></li>
      {/each}
    </ul>
  {:else}
    <p class="meta">Rien pour l'instant.</p>
  {/if}
  <div class="row">
    <input class="grow" type="number" inputmode="numeric" min="0" placeholder="Montant en po" aria-label="Montant en pièces d'or" bind:value={montant} />
    <button class="btn" onclick={() => ajuster(1)}>Ajouter</button>
    <button class="btn" onclick={() => ajuster(-1)}>Retirer</button>
  </div>
</section>

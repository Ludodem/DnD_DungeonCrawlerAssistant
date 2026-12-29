<script lang="ts">
  import { jeu } from './lib/partie.svelte';
  import Partie from './sections/Partie.svelte';
  import Preparation from './sections/Preparation.svelte';
  import Recadrage from './sections/Recadrage.svelte';
</script>

<main>
  {#if jeu.p}
    <Partie p={jeu.p} />
  {:else}
    <Preparation />
  {/if}
</main>
<Recadrage />

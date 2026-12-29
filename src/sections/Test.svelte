<script lang="ts">
  import type { Snippet } from 'svelte';

  /*
   * Un test que la table choisit de tenter. Sa difficulté reste cachée tant que le jet n'est pas décidé :
   * on annonce qu'on tente, le DD apparaît, puis on dit si c'est réussi. La Vue arbitre le montre d'avance.
   */
  let { nom, dd, arbitre = false, children }: { nom: string; dd: number; arbitre?: boolean; children?: Snippet } = $props();
  let decide = $state(false);
</script>

{#if decide}
  <div class="lab">{nom}</div>
  <div class="row">
    <span class="dd">DD {dd}</span>
    {@render children?.()}
  </div>
{:else}
  <div class="row">
    <button class="btn" onclick={() => (decide = true)}>Tenter : {nom}</button>
    {#if arbitre}<span class="meta">Arbitre : DD {dd}</span>{/if}
  </div>
{/if}

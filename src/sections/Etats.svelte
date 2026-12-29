<script lang="ts">
  import { agir } from '../lib/partie.svelte';
  import { retirerEtat } from '../moteur/partie';
  import type { Partie, Perso } from '../moteur/types';

  /* Les états en cours d'un personnage : un rappel, que la table retire quand l'état prend fin. */
  let { p, perso }: { p: Partie; perso: Perso } = $props();
  const etats = $derived(p.etats?.[perso.id] ?? []);
</script>

{#if etats.length}
  <ul class="etats" aria-label="États de {perso.nom}">
    {#each etats as e (e.id)}
      <li>
        <span><b>{e.nom}</b>{#if e.source}&nbsp;<span class="meta">({e.source})</span>{/if}{#if e.detail}<span class="meta">&nbsp;: {e.detail}</span>{/if}</span>
        <button class="btn s" aria-label="{perso.nom} n'est plus {e.nom}" onclick={() => agir((q) => retirerEtat(q, perso.id, e.id))}>Fini</button>
      </li>
    {/each}
  </ul>
{/if}

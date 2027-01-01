<script lang="ts">
  import { positif } from '../lib/format';
  import { agir } from '../lib/partie.svelte';
  import { nomSortie, SORTIES } from '../moteur/generation';
  import * as A from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';

  let { p, salle }: { p: Partie; salle: Salle } = $props();
  let resultat = $state<number | null>(null);

  /* On ne fouille qu'une salle tranquille : ni l'entrée, ni le cœur, ni en plein combat ou devant un danger. */
  const possible = $derived(
    salle.genre !== 'entree' &&
      salle.genre !== 'boss' &&
      (salle.fouillee || !(salle.combat && !salle.combat.fini)) &&
      !(salle.piege && salle.piege.etape !== 'fini') &&
      !(salle.rencontre && salle.rencontre.etape === 'debut'),
  );
  let vingt = $state(false);
  /** Les passages dérobés que la table a trouvés dans cette salle. */
  const passages = $derived(SORTIES.filter((k) => salle.portes[k]?.secret && salle.portes[k]?.trouvee));
  function fouiller() {
    if (!positif(resultat) && !vingt) return;
    const v = positif(resultat) ? resultat : 20;
    const critique = vingt;
    agir((q) => A.fouiller(q, v, undefined, critique));
  }
</script>

{#if possible}
  <section class="card sec">
    <h3>Fouiller la salle</h3>
    {#if salle.fouillee}
      {#each passages as k (k)}
        <p class="flash"><b>Un passage dérobé.</b> Vous le trouvez derrière {nomSortie(k).replace(/^(la porte|l'escalier)/, 'le mur')} : il figure maintenant parmi les sorties.</p>
      {/each}
      <p>{salle.trouve ? `Vous trouvez ${salle.trouve}, ajoutés au butin.` : passages.length ? 'Rien d’autre ici.' : 'Vous ne trouvez rien de plus ici.'}</p>
      {#if p.arbitre && ((salle.cache && !salle.cache.pris) || A.passagesCaches(salle).length) && !(salle.combat && !salle.combat.fini)}
        <div class="row"><button class="btn s" onclick={() => agir(A.fouillerTout)}>Arbitre : révéler ce qui restait caché</button></div>
      {/if}
    {:else}
      <p class="meta">Investigation ou Perception. Dix minutes, et une fois sur six une patrouille rapplique.</p>
      <div class="row">
        <input class="grow" type="number" inputmode="numeric" placeholder="Résultat du jet" aria-label="Résultat de la fouille" bind:value={resultat} />
        <button class="chip pj" class:on={vingt} aria-pressed={vingt} title="Réussite critique : on trouve forcément quelque chose" onclick={() => (vingt = !vingt)}>20 naturel</button>
        <button class="btn p" onclick={fouiller}>Fouiller</button>
      </div>
    {/if}
  </section>
{/if}

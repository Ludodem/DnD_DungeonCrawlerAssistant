<script lang="ts">
  import { themeDe } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { piecePrenable, piecesDuRite, prendrePiece } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';

  /* Un lieu béni : une partie de ce que le rite du donjon demande pousse ici. On la prend, sans test ; un gardien peut d'abord barrer le chemin. */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const R = $derived(themeDe(p).rite!);
  const piece = $derived(R.pieces[salle.piece!.i]);
  const compte = $derived(piecesDuRite(p));
  const maj = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
</script>

<section class="card">
  <h3>Un lieu béni</h3>
  {#if salle.piece!.prise}
    <p class="read">{maj(piece.n)}. {R.prise}</p>
    <p class="meta">{compte.prises.length} sur {compte.total} réunies.</p>
  {:else if piecePrenable(salle)}
    <p>Une partie du {R.quoi} pousse ici : <b>{piece.n}</b>. Elle est à vous si vous la prenez.</p>
    <button class="btn p" onclick={() => agir(prendrePiece)}>Prendre {piece.n}</button>
  {:else}
    <p>Une partie du {R.quoi} pousse ici : <b>{piece.n}</b>. Ce qui la garde ne vous laissera pas approcher : il faut d'abord s'en débarrasser.</p>
  {/if}
</section>

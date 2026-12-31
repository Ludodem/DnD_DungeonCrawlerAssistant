<script lang="ts">
  import { themeDe } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { etudierPiece, lienCompris, piecePrenable, prendrePiece } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';
  import Test from './Test.svelte';

  /*
   * Un lieu béni : une partie de ce que le rite du donjon demande pousse ici. On la prend, sans test ; un gardien
   * peut d'abord barrer le chemin. Un test, facultatif, fait comprendre ce qui la fait pousser : compris une fois,
   * c'est compris pour tous les lieux.
   */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const R = $derived(themeDe(p).rite!);
  const piece = $derived(R.pieces[salle.piece!.i]);
  const maj = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
</script>

<section class="card">
  <h3>Un lieu béni</h3>
  {#if salle.piece!.perdue}
    <p class="read">{R.perdue}</p>
  {:else if salle.piece!.prise}
    <p class="read">{maj(piece.n)}. {R.prise}</p>
  {:else if piecePrenable(salle)}
    <p>Une partie du {R.quoi} pousse ici : <b>{piece.n}</b>. Elle est à vous si vous la prenez.</p>
    <button class="btn p" onclick={() => agir(prendrePiece)}>Prendre {piece.n}</button>
  {:else}
    <p>Une partie du {R.quoi} pousse ici : <b>{piece.n}</b>. Ce qui la garde ne vous laissera pas approcher : il faut d'abord s'en débarrasser.</p>
  {/if}
  {#if !salle.piece!.perdue}
    {#if lienCompris(p)}
      <p class="read">{R.lien.r}</p>
    {:else if salle.piece!.lien === 'rate'}
      <p class="read">{R.lien.rate}</p>
    {:else}
      <div class="lab">Comprendre ce qui la fait pousser</div>
      <Test nom={R.lien.test} dd={R.lien.dd} arbitre={p.arbitre}>
        <button class="btn p" onclick={() => agir((q) => etudierPiece(q, true))}>Réussi</button>
        <button class="btn" onclick={() => agir((q) => etudierPiece(q, false))}>Raté</button>
      </Test>
    {/if}
  {/if}
</section>

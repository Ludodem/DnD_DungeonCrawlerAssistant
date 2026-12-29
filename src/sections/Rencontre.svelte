<script lang="ts">
  import { themeDe } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { type OptionRencontre, peage, rencontre } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';
  import Test from './Test.svelte';

  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const r = $derived(salle.rencontre!);
  const T = $derived(r.id === 'rescape' ? themeDe(p).rescape : themeDe(p).gardien);
  const L = $derived(p.reglages.niveau);
  const choix = (o: OptionRencontre) => agir((q) => rencontre(q, o));
</script>

<section class="card">
  <h3>{T.titre}</h3>
  {#if r.etape === 'fini'}
    <p class="read">{r.issue}</p>
  {:else}
    <p class="read">{T.accroche}</p>
    {#if r.note}<p class="msg">{r.note}</p>{/if}
    {#if r.id === 'rescape'}
      <div class="opt">
        <Test nom="Rassurer (Persuasion)" dd={11 + Math.floor(L / 3)} arbitre={p.arbitre}>
          <button class="btn p" onclick={() => choix('reussi')}>Réussi</button>
          <button class="btn" onclick={() => choix('rate')}>Raté</button>
        </Test>
      </div>
      <div class="opt">
        <Test nom="Faire plier (Intimidation)" dd={14 + Math.floor(L / 3)} arbitre={p.arbitre}>
          <button class="btn p" onclick={() => choix('intimide')}>Réussi</button>
          <button class="btn" onclick={() => choix('rate')}>Raté</button>
        </Test>
      </div>
      <div class="opt">
        <div class="row">
          <button class="btn" onclick={() => choix('cadeau')}>Donner à boire, à manger ou un soin</button>
          <button class="btn" onclick={() => choix('laisser')}>Passer son chemin</button>
        </div>
      </div>
    {:else}
      <div class="opt">
        <div class="row">
          <button class="btn p" onclick={() => choix('payer')}>Payer {peage(p, salle)} po</button>
          <span class="meta">Le groupe a noté {p.or} po de butin.</span>
        </div>
      </div>
      {#if !r.tente}
        <div class="opt">
          <Test nom="Marchander (Persuasion ou Tromperie)" dd={13 + Math.floor(L / 3)} arbitre={p.arbitre}>
            <button class="btn p" onclick={() => choix('reussi')}>Réussi</button>
            <button class="btn" onclick={() => choix('rate')}>Raté</button>
          </Test>
        </div>
      {/if}
      <div class="opt">
        <div class="row">
          <button class="btn d" onclick={() => choix('attaquer')}>Refuser et attaquer</button>
          <button class="btn" onclick={() => choix('laisser')}>Passer son chemin</button>
        </div>
      </div>
    {/if}
  {/if}
</section>

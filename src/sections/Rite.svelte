<script lang="ts">
  import { themeDe } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { accomplirRite, issueDuRite, piecesDuRite, riteOuvert } from '../moteur/partie';
  import type { Don, Partie } from '../moteur/types';

  /*
   * Le rite, au cœur du donjon : la table dépose les parties réunies et choisit ce qu'elle donne. C'est l'affaire
   * de tout le groupe : rien ici ne désigne un personnage, sauf celui que la table nomme pour un serment.
   */
  let { p }: { p: Partie } = $props();
  const R = $derived(themeDe(p).rite!);
  const compte = $derived(piecesDuRite(p));
  const noms = $derived(compte.prises.map((i) => R.pieces[i].n));
  const ORDRE: Don[] = ['butin', 'objet', 'serment'];
  let dons = $state<Don[]>([]);
  let qui = $state('');
  const basculer = (d: Don) => (dons = dons.includes(d) ? dons.filter((x) => x !== d) : [...dons, d]);
  const persos = $derived((p.persos ?? []).map((x) => x.nom).filter(Boolean));
  const issue = $derived(issueDuRite(p, dons));
</script>

{#if p.rite}
  <section class="card rite">
    <h3>Le rite</h3>
    <p class="read">{p.rite.texte}</p>
    {#if p.rite.dons.includes('objet')}<p class="meta">N'oubliez pas de rayer l'objet magique donné.</p>{/if}
    {#if p.rite.qui}<p class="meta">Serment prêté : {p.rite.qui}. C'est un engagement pour la suite de la campagne, sans règle chiffrée.</p>{/if}
  </section>
{:else if riteOuvert(p)}
  <section class="card rite">
    <h3>Le rite</h3>
    <p>{R.berceau}</p>
    <div class="lab">Ce que vous déposez</div>
    {#if noms.length}
      <p>{compte.prises.length} sur {compte.total} : {noms.join(', ')}.</p>
    {:else}
      <p>Rien : vous n'avez réuni aucune partie du {R.quoi}.</p>
    {/if}
    <div class="lab">Ce que vous donnez</div>
    <div class="decisions">
      {#each ORDRE as d}
        <button class="btn don" class:p={dons.includes(d)} aria-pressed={dons.includes(d)} onclick={() => basculer(d)}>
          {R.dons[d].nom}{d === 'butin' ? ` (${p.or} po)` : ''}
          <small>{R.dons[d].cout}</small>
        </button>
      {/each}
    </div>
    {#if dons.includes('serment')}
      <label class="field">
        <span class="lab">Qui prête serment ?</span>
        <input class="grow" list="rite-persos" bind:value={qui} placeholder="Un nom, ou plusieurs" />
        <datalist id="rite-persos">{#each persos as n}<option value={n}></option>{/each}</datalist>
      </label>
    {/if}
    <p class="meta">
      {#if !noms.length}Sans aucune partie, il n'y a rien à éveiller.
      {:else if !dons.length}Sans don, le dieu ne répond pas.
      {:else if issue === 'entier'}Tout indique que le {R.quoi} sera entier.
      {:else}Il manquera quelque chose au {R.quoi}. Donner davantage peut y suppléer.{/if}
    </p>
    <button class="btn p large" onclick={() => agir((q) => accomplirRite(q, dons, qui))}>Accomplir le rite</button>
  </section>
{/if}

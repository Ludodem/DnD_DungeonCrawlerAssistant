<script lang="ts">
  import { untrack } from 'svelte';
  import { DEFS } from '../contenu';
  import { couleurPion } from '../lib/couleurs';
  import { agir } from '../lib/partie.svelte';
  import { vivant } from '../moteur/combat';
  import * as A from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';
  import Initiative from './Initiative.svelte';
  import Monstre from './Monstre.svelte';

  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const f = $derived(salle.combat!);
  const types = $derived(Object.keys(f.inits).sort((a, b) => f.inits[b] - f.inits[a]));
  /* On ne propose en renfort que les monstres de ce donjon. */
  const duTheme = $derived(Object.entries(DEFS).filter(([t]) => t.startsWith(`${p.reglages.theme}.`)));
  let renfort = $state('');

  /* La fin du combat : une courte animation quand elle arrive sous nos yeux, pas à chaque retour dans la salle. */
  const tousTombes = $derived(f.monstres.every((m) => !vivant(m) && !m.parti));
  let enDirect = $state(false);
  let etaitFini = untrack(() => f.fini);
  let banniere = $state<HTMLElement>();
  $effect(() => {
    const fini = f.fini;
    if (fini && !etaitFini) enDirect = true;
    if (!fini) enDirect = false;
    etaitFini = fini;
  });
  $effect(() => {
    if (enDirect && banniere) banniere.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
</script>

{#if f.fini && f.range}
  <section class="card combat-range">
    <div class="row">
      <span class="pousse"><b>Combat terminé.</b> <span class="meta">{f.monstres.length} ennemi{f.monstres.length > 1 ? 's' : ''}, {f.round} round{f.round > 1 ? 's' : ''}.</span></span>
      <button class="btn s" onclick={() => agir(A.rangerCombat)}>Revoir le combat</button>
    </div>
  </section>
{:else}
<section class="card">
  {#if f.fini}
    <div class="victoire" class:direct={enDirect} bind:this={banniere} role="status">
      <svg class="embleme" viewBox="0 0 48 48" aria-hidden="true">
        <circle class="halo" cx="24" cy="24" r="21" />
        <path d="M13 12l15 15-3 3-15-15V9h3zM35 12L20 27l3 3 15-15V9h-3zM14 31l3 3-5 5-3-3zM34 31l-3 3 5 5 3-3z" />
      </svg>
      <div class="texte">
        <h3>{tousTombes ? 'Victoire !' : 'Combat clos'}</h3>
        <p class="meta">{tousTombes ? 'Tous les ennemis sont à terre.' : 'La table a mis fin au combat.'} {f.round} round{f.round > 1 ? 's' : ''}.</p>
      </div>
      <button class="btn p" onclick={() => agir(A.rangerCombat)}>Clore le combat</button>
    </div>
  {/if}
  <div class="row">
    <h3 class="pousse">Combat, round {f.round}</h3>
    {#if !f.fini}<button class="btn" onclick={() => agir(A.roundSuivant)}>Round suivant</button>{/if}
  </div>
  {#if salle.vaste && !f.fini && f.round === 1}<p class="flash"><b>Très grande salle.</b> Placez les ennemis loin de la porte par laquelle vous entrez, ceux qui tirent au plus loin. À vous de traverser sous leurs tirs, de vous abriter ou de leur répondre à distance.</p>{/if}
  {#if f.surprise && !f.fini && f.round === 1}<p class="flash"><b>Vous êtes surpris.</b> Chaque personnage lance son initiative avec un désavantage.</p>{/if}
  {#if p.persos?.length && !f.fini}
    {#key `${salle.id}:${f.num}`}<Initiative {p} {salle} />{/key}
  {/if}
  {#if !f.fini}
    <details class="aide">
      <summary>Aide : initiative, réactions, sorts</summary>
      <div class="in">
        <p class="meta">Les ennemis sont rangés par initiative, la plus haute d'abord. La CA est affichée sur chaque fiche : à vous de dire si une attaque touche.</p>
        <p class="meta"><b>Réactions.</b> Chaque ennemi en a une par round. Si un PJ sort de son allonge sans se désengager, appuyez sur « Attaque d'opportunité » sur sa fiche.</p>
        <p class="meta"><span class="tag magie">Sort</span> un sort officiel : il se contre, et s'il demande de la concentration, blesser son lanceur peut le rompre. <span class="tag">Capacité</span> un pouvoir propre au monstre : rien de tout cela ne s'y applique.</p>
      </div>
    </details>
  {/if}
  {#each types as t (t)}
    <div class="groupe" style="--pion: {couleurPion(f.lettres[t])}">
      <div class="tete">
        <span class="tok">{f.lettres[t]}</span>
        <span class="init">Initiative {f.inits[t]}{DEFS[t].tpr === 2 ? ` et ${Math.max(1, f.inits[t] - 10)}` : ''}</span>
        <span>{DEFS[t].pluriel}</span>
      </div>
      <p class="meta">{DEFS[t].allure} {DEFS[t].taille}.</p>
    </div>
    {#each f.monstres.filter((m) => m.type === t) as m (m.id)}
      <Monstre {p} {m} />
    {/each}
  {/each}
  {#if !f.fini}
    <details>
      <summary>Décisions de la table</summary>
      <div class="in">
        <div class="row"><button class="btn d" onclick={() => agir(A.clore)}>Clore le combat maintenant</button></div>
        <div class="row">
          <select class="grow" aria-label="Type d'ennemi à ajouter" bind:value={renfort}>
            {#each duTheme as [t, d]}<option value={t}>{d.nom}</option>{/each}
          </select>
          <button class="btn" onclick={() => agir((q) => A.ajouter(q, renfort || duTheme[0][0]))}>Ajouter un ennemi</button>
        </div>
      </div>
    </details>
  {/if}
</section>
{/if}

<script lang="ts">
  import { DEFS } from '../contenu';
  import { couleurPion } from '../lib/couleurs';
  import { agir } from '../lib/partie.svelte';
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
</script>

<section class="card">
  <div class="row">
    <h3 class="pousse">Combat, round {f.round}</h3>
    {#if !f.fini}<button class="btn" onclick={() => agir(A.roundSuivant)}>Round suivant</button>{/if}
  </div>
  {#if p.persos?.length && !f.fini}
    {#key `${salle.id}:${f.num}`}<Initiative {p} {salle} />{/key}
  {/if}
  <p class="meta">Les ennemis sont rangés par initiative, la plus haute d'abord. La CA est affichée sur chaque fiche : à vous de dire si une attaque touche.</p>
  <p class="meta"><b>Réactions.</b> Chaque ennemi en a une par round. Si un PJ sort de son allonge sans se désengager, appuyez sur « Attaque d'opportunité » sur sa fiche.</p>
  <p class="meta"><span class="tag magie">Sort</span> un sort officiel : il se contre, et s'il demande de la concentration, blesser son lanceur peut le rompre. <span class="tag">Capacité</span> un pouvoir propre au monstre : rien de tout cela ne s'y applique.</p>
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

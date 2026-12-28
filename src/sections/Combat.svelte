<script lang="ts">
  import { DEFS } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import * as A from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';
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
  <div>
    <div class="lab">Initiative des ennemis</div>
    <div class="chips">
      {#each types as t}
        <span class="chip"><b>{f.inits[t]}{DEFS[t].tpr === 2 ? ` et ${Math.max(1, f.inits[t] - 10)}` : ''}</b> · {f.lettres[t]} · {DEFS[t].pluriel}</span>
      {/each}
    </div>
  </div>
  <p class="meta"><span class="tag magie">Sort</span> un sort officiel : il se contre, et s'il demande de la concentration, blesser son lanceur peut le rompre. <span class="tag">Capacité</span> un pouvoir propre au monstre : rien de tout cela ne s'y applique.</p>
  <ul class="see">
    {#each types as t}
      <li><b>Pions {f.lettres[t]}, {DEFS[t].pluriel}.</b> {DEFS[t].allure} <span class="meta">{DEFS[t].taille}.</span></li>
    {/each}
  </ul>
  {#each f.monstres as m (m.id)}
    <Monstre {p} {m} />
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

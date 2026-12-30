<script lang="ts">
  import { untrack } from 'svelte';
  import { agir } from '../lib/partie.svelte';
  import { ordreConnu } from '../moteur/ordre';
  import { fixerInitiatives } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';

  /* En début de combat, la table saisit l'initiative de chaque personnage : le bandeau d'ordre de jeu s'allume. */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const f = $derived(salle.combat!);
  const connu = $derived(ordreConnu(f));
  // Valeurs de départ : celles déjà saisies pour ce combat (le composant est recréé à chaque nouveau combat).
  let valeurs = $state<Record<string, number | null>>(untrack(() => ({ ...(salle.combat?.initsPj ?? {}) })));

  let vingts = $state<Record<string, boolean>>(untrack(() => ({ ...(salle.combat?.critsPj ?? {}) })));

  function valider(e: SubmitEvent) {
    e.preventDefault();
    const saisies: Record<string, number> = {};
    for (const [id, v] of Object.entries(valeurs)) if (typeof v === 'number') saisies[id] = v;
    const crits = Object.fromEntries((p.persos ?? []).map((x) => [x.id, !!vingts[x.id]]));
    if (Object.keys(saisies).length || Object.values(crits).some(Boolean)) agir((q) => fixerInitiatives(q, saisies, crits));
  }
</script>

<details class="initiative" open={!connu}>
  <summary>Initiative des personnages</summary>
  <form class="in" onsubmit={valider}>
    <p class="meta">Chacun lance son initiative et donne son résultat. Champ vide : il passera en dernier. « 20 » : un 20 naturel, il joue avant tout le monde. À égalité, les ennemis passent d'abord.</p>
    <div class="inits">
      {#each p.persos ?? [] as x (x.id)}
        <div class="init-pj">
          <label for="init-{x.id}">{x.nom}</label>
          <div class="row">
            <input id="init-{x.id}" class="grow" type="number" inputmode="numeric" aria-label="Initiative de {x.nom}" bind:value={valeurs[x.id]} />
            <button type="button" class="chip pj" class:on={vingts[x.id]} aria-pressed={!!vingts[x.id]} aria-label="20 naturel pour {x.nom}" title="20 naturel : joue avant tout le monde" onclick={() => (vingts[x.id] = !vingts[x.id])}>20</button>
          </div>
        </div>
      {/each}
    </div>
    <div class="row"><button class="btn p" type="submit">{connu ? "Corriger l'ordre de jeu" : "Lancer l'ordre de jeu"}</button></div>
  </form>
</details>

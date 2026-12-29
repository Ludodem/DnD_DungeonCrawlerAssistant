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

  function valider(e: SubmitEvent) {
    e.preventDefault();
    const saisies: Record<string, number> = {};
    for (const [id, v] of Object.entries(valeurs)) if (typeof v === 'number') saisies[id] = v;
    if (Object.keys(saisies).length) agir((q) => fixerInitiatives(q, saisies));
  }
</script>

<details class="initiative" open={!connu}>
  <summary>Initiative des personnages</summary>
  <form class="in" onsubmit={valider}>
    <p class="meta">Chacun lance son initiative et donne son résultat. Un champ laissé vide : ce personnage passera en dernier. L'ordre du bandeau n'est qu'une proposition : touchez un médaillon pour donner la main à qui vous voulez.</p>
    <div class="inits">
      {#each p.persos ?? [] as x (x.id)}
        <label><span>{x.nom}</span><input type="number" inputmode="numeric" aria-label="Initiative de {x.nom}" bind:value={valeurs[x.id]} /></label>
      {/each}
    </div>
    <div class="row"><button class="btn p" type="submit">{connu ? "Corriger l'ordre de jeu" : "Lancer l'ordre de jeu"}</button></div>
  </form>
</details>

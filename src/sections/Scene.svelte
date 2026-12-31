<script lang="ts">
  import { themeDe } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { acquisDuSujet, choisirScene, sujetScene } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';
  import Test from './Test.svelte';

  /*
   * Une scène de salle calme. La table questionne et regarde de près, sujet par sujet : chaque réponse se lit à
   * voix haute, et celui qui anime la découvre avec les autres. Puis elle décide ; ce que son choix entraînera
   * plus tard n'est pas annoncé.
   */
  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const sc = $derived(salle.scene!);
  const D = $derived(themeDe(p).scenes[sc.id]);
  const choix = $derived(D.choix.map((c, i) => ({ ...c, i })).filter((c) => c.apres === undefined || sc.vus[c.apres] === 'dit'));
</script>

{#if D}
  <section class="card scene">
    {#if sc.etape === 'debut'}
      {#if D.choix.length}
        <h3>Une scène</h3>
        <p class="meta">Rien ne presse ici. Questionnez, regardez de près, discutez-en, puis décidez ensemble. Celui qui anime lit les réponses à voix haute.</p>
      {:else}
        <h3>À étudier</h3>
        <p class="meta">À étudier, si vous le voulez. Pour un test de connaissance, un seul jet : celui qui s'y connaît le mieux le fait, avec l'avantage si un autre personnage qui maîtrise la compétence l'aide.</p>
      {/if}
      <ul class="sujets">
        {#each D.sujets as sujet, i}
          <li>
            {#if sc.vus[i]}
              <div class="lab">{sujet.q}</div>
              <p class="read">{sc.vus[i] === 'dit' ? sujet.r : sujet.rate}</p>
              {#if acquisDuSujet(p, salle, i)}<p class="meta">{acquisDuSujet(p, salle, i)}</p>{/if}
            {:else if sujet.test}
              <div class="lab">{sujet.q}</div>
              <Test nom={sujet.test} dd={sujet.dd ?? 13} arbitre={p.arbitre}>
                <button class="btn p" onclick={() => agir((q) => sujetScene(q, i, true))}>Réussi</button>
                <button class="btn" onclick={() => agir((q) => sujetScene(q, i, false))}>Raté</button>
              </Test>
            {:else}
              <button class="btn" onclick={() => agir((q) => sujetScene(q, i))}>{sujet.q}</button>
            {/if}
          </li>
        {/each}
      </ul>
      {#if D.choix.length}
        <h4>Ce que vous décidez</h4>
        <div class="decisions">
          {#each choix as c (c.i)}
            <button class="btn p" onclick={() => agir((q) => choisirScene(q, c.i))}>{c.nom}</button>
          {/each}
          <button class="btn" onclick={() => agir((q) => choisirScene(q, -1))}>Passer votre chemin</button>
        </div>
        <p class="meta">Un choix est définitif, et ses suites ne se voient pas toutes tout de suite.</p>
      {/if}
    {:else}
      <h3>Ce que vous avez décidé</h3>
      {#if sc.choix !== undefined && D.choix[sc.choix]}<div class="lab">{D.choix[sc.choix].nom}</div>{/if}
      <p class="read">{sc.issue}</p>
    {/if}
  </section>
{/if}

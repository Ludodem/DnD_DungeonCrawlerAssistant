<script lang="ts">
  import { themeDe } from '../contenu';
  import { degatsDe, positif } from '../lib/format';
  import { agir } from '../lib/partie.svelte';
  import * as A from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';
  import Test from './Test.svelte';

  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const piege = $derived(salle.piege!);
  const t = $derived(themeDe(p).pieges[piege.id]);
  let perception = $state<number | null>(null);

  function valider() {
    if (!positif(perception)) return;
    const v = perception;
    agir((q) => A.piegePerception(q, v));
  }
</script>

<section class="card">
  {#if piege.etape === 'question'}
    <h3>Avant d'avancer</h3>
    <p>Quelque chose cloche dans cette salle. Quelle est la meilleure Perception passive du groupe ?</p>
    <div class="row">
      <input class="grow" type="number" inputmode="numeric" placeholder="Perception passive" aria-label="Meilleure Perception passive" bind:value={perception} />
      <button class="btn p" onclick={valider}>Valider</button>
      <button class="btn" onclick={() => agir((q) => A.piegeRegle(q, 'Le groupe passe sans rien déclencher.'))}>Ignorer ce danger</button>
    </div>
  {:else if piege.etape === 'vu'}
    <h3>{t.n}</h3>
    <p class="read">{t.vu}</p>
    <p>Vous pouvez contourner le danger, ou tenter de le neutraliser. {t.parade}.</p>
    <div class="row">
      <button class="btn" onclick={() => agir((q) => A.piegeRegle(q, 'Le groupe passe sans rien déclencher.'))}>On contourne</button>
    </div>
    <Test nom="Neutraliser le danger" dd={11 + Math.floor(p.reglages.niveau / 2)} arbitre={p.arbitre}>
      <button class="btn p" onclick={() => agir((q) => A.piegeRegle(q, 'Le danger est écarté.'))}>Neutralisé</button>
      <button class="btn d" onclick={() => agir(A.piegeRate)}>Raté, ça se déclenche</button>
    </Test>
  {:else}
    <h3>{t.n}</h3>
    <p class="read">{t.declenche}</p>
    <ul class="lines">
      <li>
        Cible : {t.qui}. Sauvegarde de {t.carac} <span class="big">DD {piege.dd}</span>. Échec : <span class="big">{piege.degats}</span>
        {degatsDe(t.type)}{t.echec ? `, et ${t.echec}` : ''}. Réussite : {t.moitie ? 'moitié des dégâts' : 'aucun effet'}.
      </li>
    </ul>
    <div class="row"><button class="btn p" onclick={() => agir((q) => A.piegeRegle(q))}>C'est réglé</button></div>
  {/if}
</section>

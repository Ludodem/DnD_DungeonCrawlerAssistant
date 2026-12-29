<script lang="ts">
  import { themeDe } from '../contenu';
  import { degatsDe } from '../lib/format';
  import { agir } from '../lib/partie.svelte';
  import { ouvrirCoffre } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';
  import Test from './Test.svelte';

  let { p, salle }: { p: Partie; salle: Salle } = $props();
  const coffre = $derived(salle.coffre!);
  const L = $derived(p.reglages.niveau);
  let examen = $state<number | null>(null);

  function ouvrir() {
    const v = typeof examen === 'number' && examen > 0 ? examen : undefined;
    agir((q) => ouvrirCoffre(q, v));
  }
</script>

<section class="card">
  <h3>En vue dans la salle</h3>
  {#if coffre.ouvert}
    {#if coffre.piege}
      <p class="read">Une aiguille jaillit de la serrure.</p>
      <ul class="lines">
        <li>
          <span class="tag">Piège</span> Cible : celui qui ouvre. Sauvegarde de Constitution <span class="big">DD {coffre.piege.dd}</span>. Échec :
          <span class="big">{coffre.piege.degats}</span>
          {degatsDe('poison')}, et Empoisonné pendant 1 minute. Réussite : moitié des dégâts.
        </li>
      </ul>
    {/if}
    <p>{coffre.resultat}</p>
  {:else}
    <p class="read">Vous apercevez {themeDe(p).coffre}.</p>
    {#if salle.combat && !salle.combat.fini}<p class="meta">Les ennemis sont entre vous et lui.</p>{/if}
    {#if coffre.genre === 'verrou'}
      <p>Il est verrouillé.</p>
      <Test nom="Crocheter (outils de voleur)" dd={12 + Math.floor(L / 3)} arbitre={p.arbitre} />
      <Test nom="Le briser (Force)" dd={15 + Math.floor(L / 3)} arbitre={p.arbitre} />
    {/if}
    <p class="meta">Si quelqu'un l'examine avant de l'ouvrir, saisissez son résultat d'Investigation. Sinon, laissez vide.</p>
    <div class="row">
      <input class="grow" type="number" inputmode="numeric" placeholder="Examen (facultatif)" aria-label="Résultat de l'examen du coffre" bind:value={examen} />
      <button class="btn p" onclick={ouvrir}>{coffre.genre === 'verrou' ? 'Le verrou a cédé, on ouvre' : 'Ouvrir'}</button>
    </div>
  {/if}
</section>

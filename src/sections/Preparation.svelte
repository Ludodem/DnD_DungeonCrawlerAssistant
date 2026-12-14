<script lang="ts">
  import { TITRE } from '../contenu';
  import { commencer } from '../lib/partie.svelte';
  import type { Reglages } from '../moteur/types';

  const MOTS = ['SEL', 'GEMME', 'SAUMURE', 'CRISTAL', 'GALERIE', 'PUITS'];
  const nouvelleGraine = () => `${MOTS[Math.floor(Math.random() * MOTS.length)]}-${1000 + Math.floor(Math.random() * 9000)}`;

  let n = $state(4);
  let niveau = $state(5);
  let difficulte = $state<Reglages['difficulte']>('std');
  let longueur = $state<Reglages['longueur']>('moyen');
  let graine = $state(nouvelleGraine());

  function descendre(e: SubmitEvent) {
    e.preventDefault();
    commencer({ n, niveau, difficulte, longueur, graine: graine.trim().toUpperCase() || nouvelleGraine() });
    scrollTo(0, 0);
  }
</script>

<header class="top">
  <h1>{TITRE}</h1>
  <p>Un donjon sans maître du jeu pour D&amp;D 2024. L'outil garde les secrets et dit ce que font les monstres. Vous jouez sur votre grille, et c'est toujours la table qui tranche.</p>
</header>

<section class="card">
  <h2>Préparer la descente</h2>
  <form class="fields" onsubmit={descendre}>
    <div class="field">
      <label for="c-n">Personnages</label>
      <select id="c-n" bind:value={n}>
        {#each [2, 3, 4, 5, 6, 7, 8] as v}<option value={v}>{v}</option>{/each}
      </select>
    </div>
    <div class="field">
      <label for="c-niveau">Niveau moyen</label>
      <select id="c-niveau" bind:value={niveau}>
        {#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as v}<option value={v}>{v}</option>{/each}
      </select>
    </div>
    <div class="field">
      <label for="c-difficulte">Difficulté</label>
      <select id="c-difficulte" bind:value={difficulte}>
        <option value="doux">Tranquille</option>
        <option value="std">Standard</option>
        <option value="rude">Rude</option>
      </select>
    </div>
    <div class="field">
      <label for="c-longueur">Longueur</label>
      <select id="c-longueur" bind:value={longueur}>
        <option value="court">Courte, 5 salles</option>
        <option value="moyen">Moyenne, 7 salles</option>
        <option value="long">Longue, 9 salles</option>
      </select>
    </div>
    <div class="field large">
      <label for="c-graine">Graine du donjon</label>
      <div class="seed">
        <input id="c-graine" maxlength="12" autocomplete="off" spellcheck="false" bind:value={graine} />
        <button type="button" class="btn" onclick={() => (graine = nouvelleGraine())}>Autre</button>
      </div>
    </div>
    <button class="btn p large" type="submit">Descendre dans la saline</button>
  </form>
  <ul class="how">
    <li>Une même graine redonne le même donjon. Changez-la pour en découvrir un autre.</li>
    <li>Dessinez chaque salle sur votre grille d'après le plan affiché, puis placez vos pions.</li>
    <li>À votre tour, saisissez vos dégâts. Au tour d'un monstre, touchez « Jouer son tour ».</li>
    <li>Rien ne bloque : l'arbitre peut tuer un monstre, clore un combat ou ouvrir une porte à tout moment.</li>
  </ul>
</section>

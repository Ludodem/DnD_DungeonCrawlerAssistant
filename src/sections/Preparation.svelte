<script lang="ts">
  import { ATTRIBUTION, THEMES } from '../contenu';
  import { commencer, lireGroupe, type Nom } from '../lib/partie.svelte';
  import type { Reglages } from '../moteur/types';

  const MOTS = ['GEMME', 'CORBEAU', 'CRISTAL', 'GALERIE', 'PUITS', 'LANTERNE', 'CENDRE', 'CUIVRE'];
  const nouvelleGraine = () => `${MOTS[Math.floor(Math.random() * MOTS.length)]}-${1000 + Math.floor(Math.random() * 9000)}`;

  let theme = $state('saline');
  let n = $state(4);
  let niveau = $state(5);
  let difficulte = $state<Reglages['difficulte']>('std');
  let longueur = $state<Reglages['longueur']>('moyen');
  let graine = $state(nouvelleGraine());
  /* Le groupe de la dernière fois, complété ou raccourci selon le nombre de personnages. */
  const connus = lireGroupe();
  let noms = $state<Nom[]>(Array.from({ length: 8 }, (_, i) => connus[i] ?? { nom: '', joueur: '' }));
  if (connus.length >= 2) n = Math.min(8, connus.length);

  function partir(e: SubmitEvent) {
    e.preventDefault();
    commencer({ theme, n, niveau, difficulte, longueur, graine: graine.trim().toUpperCase() || nouvelleGraine() }, noms.slice(0, n));
    scrollTo(0, 0);
  }
</script>

<header class="top">
  <h1>Donjon sans MJ</h1>
  <p>Des donjons pour D&amp;D 2024, sans maître du jeu. L'outil garde les secrets et dit ce que font les monstres. Vous jouez sur votre grille, et c'est toujours la table qui tranche.</p>
</header>

<section class="card">
  <h2>Préparer l'expédition</h2>
  <form class="fields" onsubmit={partir}>
    <div class="field large">
      <label for="c-theme">Donjon</label>
      <select id="c-theme" bind:value={theme}>
        {#each Object.values(THEMES) as t}<option value={t.id}>{t.titre}</option>{/each}
      </select>
      <span class="meta">{THEMES[theme].resume}</span>
    </div>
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
    <fieldset class="field large groupe-noms">
      <legend class="lab">Le groupe</legend>
      <span class="meta">Facultatif : avec des noms, l'outil tient les statistiques de chacun (dégâts, soins, chutes) et les donne au bilan.</span>
      {#each noms.slice(0, n) as x, i}
        <div class="row">
          <input class="grow" placeholder="Personnage {i + 1}" aria-label="Nom du personnage {i + 1}" maxlength="24" autocomplete="off" bind:value={x.nom} />
          <input class="grow" placeholder="Joueur" aria-label="Joueur du personnage {i + 1}" maxlength="24" autocomplete="off" bind:value={x.joueur} />
        </div>
      {/each}
    </fieldset>
    <div class="field large">
      <label for="c-graine">Graine du donjon</label>
      <div class="seed">
        <input id="c-graine" maxlength="12" autocomplete="off" spellcheck="false" bind:value={graine} />
        <button type="button" class="btn" onclick={() => (graine = nouvelleGraine())}>Autre</button>
      </div>
    </div>
    <button class="btn p large" type="submit">{THEMES[theme].verbe}</button>
  </form>
  <ul class="how">
    <li>Une même graine redonne le même donjon. Changez-la pour en découvrir un autre.</li>
    <li>Dessinez chaque salle sur votre grille d'après le plan affiché, puis placez vos pions.</li>
    <li>À votre tour, saisissez vos dégâts. Au tour d'un monstre, touchez « Jouer son tour ».</li>
    <li>Rien ne bloque : l'arbitre peut tuer un monstre, clore un combat ou ouvrir une porte à tout moment.</li>
  </ul>
</section>

<p class="pied">{ATTRIBUTION}</p>

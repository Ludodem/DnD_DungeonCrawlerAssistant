<script lang="ts">
  import { ATTRIBUTION, THEMES } from '../contenu';
  import { imageDuDonjon } from '../lib/decor';
  import { commencer, lireGroupe, type Nom } from '../lib/partie.svelte';
  import { ouvrirPortrait, portraitDe } from '../lib/portraits.svelte';
  import { nbSalles } from '../moteur/generation';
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

  /** Le personnage dont on a touché le médaillon sans qu'il ait de nom : on le dit, au lieu de ne rien faire. */
  let sansNom = $state(-1);
  function portraitDu(i: number): void {
    const nom = noms[i].nom.trim();
    if (nom) {
      sansNom = -1;
      ouvrirPortrait(nom);
      return;
    }
    sansNom = i;
    document.getElementById(`c-nom-${i}`)?.focus();
  }
</script>

<div class="ecran" data-donjon={theme}>
<header class="top hero grand" style={imageDuDonjon(theme) ? `background-image: url(${imageDuDonjon(theme)})` : undefined}>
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
        <option value="court">Courte, 5 salles, 3 combats</option>
        <option value="moyen">Moyenne, 8 salles, 4 combats</option>
        <option value="long">Longue, 11 salles, 5 combats</option>
        <option value="expedition">Expédition, {nbSalles(THEMES[theme], 'expedition')} salles, 6 combats</option>
      </select>
    </div>
    <fieldset class="field large groupe-noms">
      <legend class="lab">Le groupe : {n} personnages</legend>
      <span class="meta">Une ligne par personnage. Les noms sont facultatifs : avec eux, l'outil tient l'ordre de jeu et les statistiques de chacun.</span>
      <div class="ligne-pj" aria-hidden="true"><span></span><span class="lab">Personnage</span><span class="lab">Joué par</span></div>
      {#each noms.slice(0, n) as x, i}
        {@const portrait = portraitDe(x.nom)}
        <div class="ligne-pj">
          <button type="button" class="rond" class:pret={!!x.nom.trim()} title={x.nom.trim() ? 'Choisir un portrait' : "Saisissez d'abord le nom"} aria-label="Portrait du personnage {i + 1}" onclick={() => portraitDu(i)}>
            {#if portrait}<img src={portrait} alt="Portrait de {x.nom}" />{:else}{i + 1}{/if}
          </button>
          <input id="c-nom-{i}" placeholder="Nom du personnage" aria-label="Nom du personnage {i + 1}" maxlength="24" autocomplete="off" bind:value={x.nom} />
          <input placeholder="Joueur" aria-label="Joueur du personnage {i + 1}" maxlength="24" autocomplete="off" bind:value={x.joueur} />
        </div>
        {#if sansNom === i && !x.nom.trim()}<p class="flash" role="status">Donnez d'abord un nom à ce personnage : son portrait est rangé sous ce nom.</p>{/if}
      {/each}
      <div class="row">
        <button type="button" class="btn s" disabled={n >= 8} onclick={() => n++}>Ajouter un personnage</button>
        <button type="button" class="btn s" disabled={n <= 2} onclick={() => n--}>Retirer le dernier</button>
      </div>
      <span class="meta">Portrait : une fois le nom saisi, touchez le rond numéroté pour choisir une image dans la galerie du groupe, ou en importer une, puis la cadrer.</span>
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
</div>

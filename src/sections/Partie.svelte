<script lang="ts">
  import { untrack } from 'svelte';
  import { themeDe } from '../contenu';
  import { metres } from '../lib/format';
  import { affichage, basculerLegende } from '../lib/affichage.svelte';
  import { imageDuDonjon } from '../lib/decor';
  import { elements, reliefGenant } from '../lib/legende';
  import { agir, annuler, jeu } from '../lib/partie.svelte';
  import { estMobile } from '../moteur/decor';
  import { ordreConnu } from '../moteur/ordre';
  import { piecesDuRite, basculerArbitre, revenir, sortir } from '../moteur/partie';
  import type { Partie } from '../moteur/types';
  import Bilan from './Bilan.svelte';
  import Butin from './Butin.svelte';
  import { nomEtage } from '../moteur/generation';
  import Carte from './Carte.svelte';
  import Curiosite from './Curiosite.svelte';
  import Piece from './Piece.svelte';
  import Rite from './Rite.svelte';
  import Scene from './Scene.svelte';
  import Coffre from './Coffre.svelte';
  import Combat from './Combat.svelte';
  import Fouille from './Fouille.svelte';
  import Groupe from './Groupe.svelte';
  import Ordre from './Ordre.svelte';
  import Repos from './Repos.svelte';
  import Piege from './Piege.svelte';
  import Plan from './Plan.svelte';
  import Rencontre from './Rencontre.svelte';
  import Sorties from './Sorties.svelte';

  let { p }: { p: Partie } = $props();
  const theme = $derived(themeDe(p));
  const salle = $derived(p.salles[p.ici]);
  const legende = $derived(elements(p, salle));
  const image = $derived(imageDuDonjon(p.reglages.theme));
  /* Les meubles de la salle se déplacent à la demande, pour préparer le terrain. */
  let deplacer = $state(false);
  const meubles = $derived(salle.decors.some((d) => estMobile(salle, d)));
  // On range l'option en changeant de salle, pas à chaque « Annuler ».
  let salleVue = untrack(() => salle.id);
  $effect(() => {
    if (salle.id === salleVue) return;
    salleVue = salle.id;
    deplacer = false;
  });
  const bandeau = $derived(!!p.persos?.length && ordreConnu(salle.combat));
  const rite = $derived(piecesDuRite(p));
  let voirButin = $state(false);

  function versBilan() {
    agir(sortir);
    scrollTo(0, 0);
  }
  function versDonjon() {
    agir(revenir);
    scrollTo(0, 0);
  }
</script>

<div class="ecran" data-donjon={p.reglages.theme}>
<div class="bar">
  <span class="name">{theme.titre}</span>
  <button class="outil" disabled={!jeu.annulables} aria-label="Annuler" onclick={annuler}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg><span>Annuler</span>
  </button>
  {#if p.sorti}
    <button class="btn s" onclick={versDonjon}>Revenir dans le donjon</button>
  {:else}
    <button class="outil" aria-expanded={voirButin} aria-label="Butin · {p.or} po" onclick={() => (voirButin = !voirButin)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M9.5 14.3c.5 1 1.4 1.5 2.5 1.5 1.4 0 2.5-.8 2.5-1.9s-1-1.6-2.5-1.9-2.5-.8-2.5-1.9 1.1-1.9 2.5-1.9c1.1 0 2 .5 2.5 1.5M12 6.5v11" /></svg><span>{p.or} po</span>
    </button>
    {#if theme.rite}
      <span class="outil compteur" aria-label="Parties du {theme.rite.quoi} réunies : {rite.prises.length} sur {rite.total}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c-4-2.5-7-5.7-7-9.6C5 8 7.2 6 9.6 6c1 0 1.8.4 2.4 1 .6-.6 1.400-1 2.4-1C16.800 6 19 8 19 11.400c0 3.900-3 7.100-7 9.600zM12 7V3" /></svg><span>{rite.prises.length}/{rite.total}</span>
      </span>
    {/if}
    <button class="outil" aria-pressed={p.arbitre} aria-label="Vue arbitre : {p.arbitre ? 'oui' : 'non'}" onclick={() => agir(basculerArbitre)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg><span>Arbitre</span>
    </button>
    <button class="outil" aria-label="Sortir du donjon" onclick={versBilan}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h5v18h-5M10 17l5-5-5-5M15 12H3" /></svg><span>Sortir</span>
    </button>
    {#if bandeau}<Ordre {p} {salle} />{/if}
    <Groupe {p} puces={!bandeau} />
  {/if}
</div>

{#if p.sorti}
  <Bilan {p} />
{:else}
  {#if p.annonce}<div class="flash">{p.annonce}</div>{/if}
  {#if voirButin}<Butin {p} />{/if}
  {#if p.gagne}
    <section class="card">
      <h2>{theme.victoire}</h2>
      <p class="read">{theme.fin}</p>
      <div class="row"><button class="btn p" onclick={versBilan}>Sortir du donjon et compter l'XP</button></div>
    </section>
  {/if}

  <section class="card salle">
    <div class="hero" style={image ? `background-image: url(${image})` : undefined}>
      <h2>{salle.nom}</h2>
      <span class="meta">{nomEtage(p, salle.etage ?? 0)} · {salle.l} × {salle.h} cases, soit {metres(salle.l)} m × {metres(salle.h)} m</span>
    </div>
    {#if salle.genre === 'entree'}<p class="intro">{theme.intro}</p>{/if}
    <p class="read lettrine">{salle.texte}</p>
    <div class="plan"><Plan {p} {salle} mobile={deplacer && meubles} /></div>
    <div class="row">
      <span class="meta pousse">{deplacer && meubles ? 'Faites glisser un meuble vers une case libre.' : "Touchez une case du plan pour savoir ce qui s'y trouve."}</span>
      {#if meubles}<button class="btn s" aria-pressed={deplacer} onclick={() => (deplacer = !deplacer)}>{deplacer ? 'Meubles en place' : 'Déplacer les meubles'}</button>{/if}
      <button class="btn s" aria-expanded={affichage.legende} aria-controls="legende-du-plan" onclick={basculerLegende}>{affichage.legende ? 'Masquer la légende' : 'Afficher la légende'}</button>
    </div>
    {#if affichage.legende}
      <ul class="regles" id="legende-du-plan">
        {#each legende as e}
          <li><i class="pastille {e.cle}" style={e.couleur ? `--pion: ${e.couleur}` : undefined}></i><span><b>{e.nom}</b>{e.regle ? ` : ${e.regle}.` : ''}</span></li>
        {/each}
      </ul>
    {/if}
    {#if reliefGenant(salle) && salle.combat && !salle.combat.fini}
      <p class="meta">Les ennemis qui marchent contournent les zones dangereuses et prennent les marches. Ceux qui volent ou flottent les ignorent.</p>
    {/if}
  </section>

  {#if salle.piege && salle.piege.etape !== 'fini'}{#key salle.id}<Piege {p} {salle} />{/key}{/if}
  {#if salle.rencontre && salle.rencontre.etape !== 'combat'}{#key salle.id}<Rencontre {p} {salle} />{/key}{/if}
  {#if salle.echos?.length}
    <section class="card">
      <h3>Vos choix vous rattrapent</h3>
      {#each salle.echos as e}<p class="read">{e}</p>{/each}
    </section>
  {/if}
  {#if salle.piece}{#key salle.id}<Piece {p} {salle} />{/key}{/if}
  {#if theme.rite && salle.genre === 'boss'}<Rite {p} />{/if}
  {#if salle.scene}{#key salle.id}<Scene {p} {salle} />{/key}{/if}
  {#if salle.curiosite}{#key salle.id}<Curiosite {p} {salle} />{/key}{/if}
  {#if salle.combat}<Combat {p} {salle} />{/if}
  {#if salle.coffre}{#key salle.id}<Coffre {p} {salle} />{/key}{/if}
  {#key salle.id}<Fouille {p} {salle} />{/key}
  <Repos {p} {salle} />
  <Sorties {p} {salle} />
  <Carte {p} />
{/if}
</div>

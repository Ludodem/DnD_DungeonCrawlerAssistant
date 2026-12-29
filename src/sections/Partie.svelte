<script lang="ts">
  import { themeDe } from '../contenu';
  import { metres } from '../lib/format';
  import { affichage, basculerLegende } from '../lib/affichage.svelte';
  import { elements, reliefGenant } from '../lib/legende';
  import { agir, annuler, jeu } from '../lib/partie.svelte';
  import { ordreConnu } from '../moteur/ordre';
  import { basculerArbitre, revenir, sortir } from '../moteur/partie';
  import type { Partie } from '../moteur/types';
  import Bilan from './Bilan.svelte';
  import Butin from './Butin.svelte';
  import Carte from './Carte.svelte';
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
  const bandeau = $derived(!!p.persos?.length && ordreConnu(salle.combat));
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

<div class="bar">
  <span class="name">{theme.titre}</span>
  <button class="btn s" disabled={!jeu.annulables} onclick={annuler}>Annuler</button>
  {#if p.sorti}
    <button class="btn s" onclick={versDonjon}>Revenir dans le donjon</button>
  {:else}
    <button class="btn s" aria-expanded={voirButin} onclick={() => (voirButin = !voirButin)}>Butin · {p.or} po</button>
    <button class="btn s" aria-pressed={p.arbitre} onclick={() => agir(basculerArbitre)}>Vue arbitre : {p.arbitre ? 'oui' : 'non'}</button>
    <button class="btn s" onclick={versBilan}>Sortir du donjon</button>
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

  <section class="card">
    <div class="row">
      <h2 class="pousse">{salle.nom}</h2>
      <span class="meta">{salle.l} × {salle.h} cases, soit {metres(salle.l)} m × {metres(salle.h)} m</span>
    </div>
    {#if salle.genre === 'entree'}<p>{theme.intro}</p>{/if}
    <p class="read">{salle.texte}</p>
    <div class="plan"><Plan {p} {salle} /></div>
    <div class="row">
      <span class="meta pousse">Touchez une case du plan pour savoir ce qui s'y trouve.</span>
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
      <p class="meta">Les ennemis qui marchent contournent les zones dangereuses et prennent les escaliers. Ceux qui volent ou flottent les ignorent.</p>
    {/if}
  </section>

  {#if salle.piege && salle.piege.etape !== 'fini'}{#key salle.id}<Piege {p} {salle} />{/key}{/if}
  {#if salle.rencontre && salle.rencontre.etape !== 'combat'}{#key salle.id}<Rencontre {p} {salle} />{/key}{/if}
  {#if salle.combat}<Combat {p} {salle} />{/if}
  {#if salle.coffre}{#key salle.id}<Coffre {p} {salle} />{/key}{/if}
  {#key salle.id}<Fouille {p} {salle} />{/key}
  <Repos {p} {salle} />
  <Sorties {p} {salle} />
  <Carte {p} />
{/if}

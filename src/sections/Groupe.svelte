<script lang="ts">
  import { positif } from '../lib/format';
  import { agir, noter } from '../lib/partie.svelte';
  import { ouvrirPortrait, portraitDe } from '../lib/portraits.svelte';
  import { saisie } from '../lib/saisie.svelte';
  import { ETATS } from '../moteur/etats';
  import * as A from '../moteur/partie';
  import { statistiques } from '../moteur/stats';
  import type { Partie } from '../moteur/types';
  import Etats from './Etats.svelte';

  /* Le groupe, toujours sous la main : on désigne qui agit, et l'outil note pour lui ce qui se passe. */
  /* `puces` : faux pendant un combat ordonné, où le bandeau d'ordre de jeu sert déjà à désigner. */
  let { p, puces = true }: { p: Partie; puces?: boolean } = $props();
  const persos = $derived(p.persos ?? []);
  const choisi = $derived(persos.find((x) => x.id === p.choisi));
  const compte = $derived(choisi ? statistiques(p).persos.find((x) => x.id === choisi.id) : undefined);
  let montant = $state<number | null>(null);
  /* Le volet se referme après chaque saisie : la barre reste petite au-dessus du combat. */
  let ouvert = $state(false);
  let etat = $state(ETATS[0]);
  const nbEtats = (id: string) => p.etats?.[id]?.length ?? 0;

  function designer(id: string) {
    saisie.nom = '';
    noter((q) => A.designer(q, id));
  }
  function noterMontant(f: (q: Partie, v: number) => void) {
    if (!positif(montant)) return;
    const v = montant;
    agir((q) => f(q, v));
    montant = null;
    ouvert = false;
  }
</script>

{#if persos.length}
  <div class="equipe">
    {#if puces}
      <div class="chips">
        <span class="lab">Qui agit ?</span>
        {#each persos as x (x.id)}
          <button class="chip pj" class:on={x.id === p.choisi} aria-pressed={x.id === p.choisi} title={x.joueur} onclick={() => designer(x.id)}>{x.nom}{#if nbEtats(x.id)}&nbsp;<span class="nb" aria-label="{nbEtats(x.id)} état{nbEtats(x.id) > 1 ? 's' : ''} en cours">{nbEtats(x.id)}</span>{/if}</button>
        {/each}
      </div>
    {/if}
    {#if choisi}<Etats {p} perso={choisi} />{/if}
    {#if choisi && compte}
      <details bind:open={ouvert}>
        <summary>{choisi.nom} : {compte.degats} infligés · {compte.subis} subis · {compte.soins} soignés · {compte.ko} chute{compte.ko > 1 ? 's' : ''}</summary>
        <div class="in">
          <input placeholder="Nom de son attaque (facultatif)" aria-label="Nom de l'attaque de {choisi.nom}" maxlength="40" bind:value={saisie.nom} />
          <div class="row">
            <input class="grow" type="number" inputmode="numeric" min="0" placeholder="PV" aria-label="Points de vie perdus ou rendus par {choisi.nom}" bind:value={montant} />
            <button class="btn s" onclick={() => noterMontant((q, v) => A.pjSubit(q, v))}>Il les subit</button>
            <button class="btn s" onclick={() => noterMontant((q, v) => A.pjSoigne(q, v))}>Il les soigne</button>
          </div>
          <div class="row">
            <select class="grow" aria-label="État à poser sur {choisi.nom}" bind:value={etat}>
              {#each ETATS as e}<option>{e}</option>{/each}
            </select>
            <button class="btn s" onclick={() => (agir((q) => A.ajouterEtat(q, choisi.id, etat)), (ouvert = false))}>Poser cet état</button>
          </div>
          <div class="row">
            <button class="btn s d" onclick={() => (agir(A.pjTombe), (ouvert = false))}>{choisi.nom} tombe à 0 PV</button>
<button class="btn s" onclick={() => ouvrirPortrait(choisi.nom)}>{portraitDe(choisi.nom) ? 'Changer son portrait' : 'Lui donner un portrait'}</button>
          </div>
        </div>
      </details>
    {/if}
  </div>
{/if}

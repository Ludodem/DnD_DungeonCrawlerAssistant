<script lang="ts">
  import { degatsDe } from '../lib/format';
  import type { Ligne } from '../moteur/types';

  let { lignes }: { lignes: Ligne[] } = $props();
</script>

<ul class="lines">
  {#each lignes as l}
    {#if l.k === 'move'}
      <li><b>Déplacement.</b> {l.t}</li>
    {:else if l.k === 'info'}
      <li>{l.t}</li>
    {:else if l.k === 'if'}
      <li class="l-if">{l.t}</li>
    {:else if l.k === 'sign'}
      <li class="l-sign"><b>Ce que vous voyez.</b> {l.t}</li>
    {:else if l.k === 'atk'}
      {@const haut = Math.max(l.d1, l.d2)}
      {@const bas = Math.min(l.d1, l.d2)}
      <li>
        <b>{l.nom}.</b>
        <span class="big">{l.d1 + l.bonus}</span> pour toucher, <span class="big">{l.degats}</span>
        {degatsDe(l.type)}.{#if l.d1 === 20}&nbsp;20 naturel : coup critique, {l.critique} dégâts.{:else if l.d1 === 1}&nbsp;1 naturel : raté.{/if}
        <small>
          Avec avantage : {haut + l.bonus}{#if haut === 20 && l.d1 !== 20}&nbsp;(20 naturel, {l.critique} dégâts){/if} · avec désavantage : {bas + l.bonus}{#if bas === 1 && l.d1 !== 1}&nbsp;(1 naturel){/if}
        </small>
        {#if l.note}<small>{l.note}</small>{/if}
      </li>
    {:else if l.k === 'save'}
      <li>
        <b>{l.nom}.</b> Zone : {l.zone}. Sauvegarde de {l.carac} <span class="big">DD {l.dd}</span>. Échec : <span class="big">{l.degats}</span>
        {degatsDe(l.type)}{l.echec ? `, et ${l.echec}` : ''}. Réussite : {l.moitie ? 'moitié des dégâts' : 'aucun effet'}.
      </li>
    {/if}
  {/each}
</ul>

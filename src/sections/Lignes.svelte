<script lang="ts">
  import { degatsDe } from '../lib/format';
  import type { Ligne, Perso } from '../moteur/types';

  interface Touches {
    persos: Perso[];
    etat: (i: number, pj: string) => { cran: 0 | 1 | 2; montant: number; ajuste?: boolean };
    basculer: (i: number, pj: string) => void;
    ajuster: (i: number, pj: string, montant: number) => void;
  }
  /* La ligne dont on corrige les dégâts à la main (résistance, parade, réduction). */
  let enReglage = $state<number | null>(null);
  /* `touches` : sous chaque attaque, un bouton par personnage pour noter qui l'a prise. */
  let { lignes, touches }: { lignes: Ligne[]; touches?: Touches } = $props();
</script>

{#snippet puces(i: number, titre: string, second: string)}
  {#if touches}
    {@const notes = touches.persos.filter((x) => touches.etat(i, x.id).cran > 0)}
    <div class="chips qui-touche">
      <span class="meta">{titre}</span>
      {#each touches.persos as x (x.id)}
        {@const e = touches.etat(i, x.id)}
        <button class="chip pj" class:on={e.cran > 0} aria-pressed={e.cran > 0} onclick={() => touches.basculer(i, x.id)}>{x.nom}{e.cran ? ` −${e.montant}${e.ajuste ? ' ajusté' : e.cran === 2 ? ` ${second}` : ''}` : ''}</button>
      {/each}
      {#if notes.length}<button class="chip regler" aria-expanded={enReglage === i} onclick={() => (enReglage = enReglage === i ? null : i)}>Ajuster</button>{/if}
    </div>
    {#if enReglage === i && notes.length}
      <div class="reglages">
        {#each notes as x (x.id)}
          {@const e = touches.etat(i, x.id)}
          <label>
            <span>{x.nom}</span>
            <input type="number" inputmode="numeric" min="0" aria-label="Dégâts vraiment pris par {x.nom}" value={e.montant} onchange={(ev) => touches.ajuster(i, x.id, Number(ev.currentTarget.value))} />
            <button class="btn s" type="button" onclick={() => touches.ajuster(i, x.id, Math.floor(e.montant / 2))}>Moitié</button>
          </label>
        {/each}
      </div>
    {/if}
  {/if}
{/snippet}

<ul class="lines">
  {#each lignes as l, i}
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
      {@const critique = l.critique + (l.plus?.critique ?? 0)}
      {@const vingt = l.d1 === 20}
      <li class:critique={vingt}>
        {#if vingt}<div class="eclat" role="status">Coup critique ! <span>20 naturel</span></div>{/if}
        <span class="tag" class:magie={l.sort}>{l.sort ? 'Sort' : 'Attaque'}</span>
        <b>{l.nom}</b>{#if l.en && l.en !== l.nom}&nbsp;<span class="en">{l.en}</span>{/if}<b>.</b>
        {#if vingt}
          L'attaque touche : <span class="big">{l.critique}</span>
          {degatsDe(l.type)}{#if l.plus}&nbsp;et <span class="big">{l.plus.critique}</span> {degatsDe(l.plus.type)}{/if}.
          <small>Dégâts normaux ({l.degats + (l.plus?.degats ?? 0)}) plus le maximum des dés. Avec désavantage : {bas + l.bonus} pour toucher, {l.degats + (l.plus?.degats ?? 0)} dégâts{#if bas === 1}&nbsp;(1 naturel, raté){/if}.</small>
        {:else}
          <span class="big">{l.d1 + l.bonus}</span> pour toucher, <span class="big">{l.degats}</span>
          {degatsDe(l.type)}{#if l.plus}&nbsp;et <span class="big">{l.plus.degats}</span> {degatsDe(l.plus.type)}{/if}.{#if l.d1 === 1}&nbsp;<b>1 naturel : raté.</b>{/if}
          <small>
            Avec avantage : {haut + l.bonus}{#if haut === 20}&nbsp;(20 naturel : critique, {critique} dégâts){/if} · avec désavantage : {bas + l.bonus}{#if bas === 1 && l.d1 !== 1}&nbsp;(1 naturel){/if} · en cas de critique : {critique} dégâts
          </small>
        {/if}
        {#if l.note}<small>{l.note}</small>{/if}
        {#if touches}{@render puces(i, 'Touché :', 'critique')}{/if}
      </li>
    {:else if l.k === 'save'}
      <li>
        <span class="tag" class:magie={l.sort}>{l.sort ? 'Sort' : 'Capacité'}</span>
        <b>{l.nom}</b>{#if l.en && l.en !== l.nom}&nbsp;<span class="en">{l.en}</span>{/if}<b>.</b> Cible : {l.zone}. Sauvegarde de {l.carac} <span class="big">DD {l.dd}</span>.
        {#if l.degats}
          Échec : <span class="big">{l.degats}</span> {degatsDe(l.type)}{l.echec ? `, et ${l.echec}` : ''}. Réussite : {l.moitie ? 'moitié des dégâts' : 'aucun effet'}.
          {#if touches}{@render puces(i, 'Dans la zone :', 'moitié')}{/if}
        {:else}
          Échec : {l.echec}. Réussite : aucun effet.
          {#if touches}
            <div class="chips qui-touche">
              <span class="meta">Ont raté :</span>
              {#each touches.persos as x (x.id)}
                {@const e = touches.etat(i, x.id)}
                <button class="chip pj" class:on={e.cran > 0} aria-pressed={e.cran > 0} onclick={() => touches.basculer(i, x.id)}>{x.nom}</button>
              {/each}
            </div>
          {/if}
        {/if}
      </li>
    {/if}
  {/each}
</ul>

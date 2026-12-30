<script lang="ts">
  import { DEFS } from '../contenu';
  import { couleurPion } from '../lib/couleurs';
  import { CARACS, etatPv, positif, TYPES_DEGATS } from '../lib/format';
  import { agir } from '../lib/partie.svelte';
  import { saisie } from '../lib/saisie.svelte';
  import { attaqueDeBase, caDe, vivant } from '../moteur/combat';
  import { base } from '../moteur/echelle';
  import * as A from '../moteur/partie';
  import { bilingue } from '../moteur/sorts';
  import type { Monstre, Partie } from '../moteur/types';
  import { valeur } from '../moteur/xp';
  import Lignes from './Lignes.svelte';

  let { p, m }: { p: Partie; m: Monstre } = $props();

  let montant = $state<number | null>(null);
  let type = $state('');
  let attaque = $state<number | null>(null);

  const def = $derived(DEFS[m.type]);
  const etat = $derived(etatPv(m));
  const tpr = $derived(def.tpr ?? 1);
  const aJoue = $derived(m.joue >= tpr);
  const connu = $derived(Object.entries(p.connu[m.type] ?? {}));
  /** Il a de quoi frapper au corps à corps un PJ qui s'éloigne. */
  const frappeDePres = $derived(!!attaqueDeBase(def, p.reglages.niveau, p.reglages.n));

  const persos = $derived(p.persos ?? []);
  const auteur = $derived(persos.find((x) => x.id === p.choisi));
  // Un autre personnage agit : son type de dégâts n'est pas celui du précédent.
  $effect(() => {
    void p.choisi;
    type = '';
  });
  /** Pour noter qui un monstre a touché, sous chacune de ses attaques. */
  const touches = (reaction: boolean) =>
    persos.length
      ? { persos, etat: (i: number, pj: string) => A.toucheNotee(p, m, reaction, i, pj), basculer: (i: number, pj: string) => agir((q) => A.pjTouche(q, m.id, reaction, i, pj)), ajuster: (i: number, pj: string, v: number) => agir((q) => A.pjAjuste(q, m.id, reaction, i, pj, v)) }
      : undefined;

  /** `suite` : ces dégâts font partie de la même attaque que les précédents (une zone sur plusieurs ennemis). */
  function infliger(suite = false) {
    if (!positif(montant)) return;
    const v = montant;
    agir((q) => A.degats(q, m.id, v, type, { suite, nom: saisie.nom }));
    montant = null;
  }
  function soigner() {
    if (!positif(montant)) return;
    const v = montant;
    agir((q) => A.soin(q, m.id, v));
    montant = null;
  }
  function toucher() {
    if (!positif(attaque)) return;
    const v = attaque;
    agir((q) => A.touche(q, m.id, v));
  }
</script>

<article id="mon-{m.id}" class="mon h{etat[0]}" class:out={!vivant(m)}>
  <header>
    <span class="tok" style="--pion: {couleurPion(m.label)}">{m.label}</span>
    <h4>{def.nom}</h4>
    {#if vivant(m)}<span class="pill ca">CA {caDe(p, m)}</span>{/if}
    <span class="pill">{etat[1]}</span>
  </header>
  {#if connu.length || (m.conc && vivant(m))}
    <div class="chips">
      {#if m.conc && vivant(m)}<span class="chip c">Se concentre : {bilingue(m.conc)}</span>{/if}
      {#each connu as [t, s]}
        <span class="chip" class:v={s === 'vul'} class:r={s !== 'vul'}>{s === 'vul' ? 'Point faible' : s === 'imm' ? 'Insensible' : 'Résiste'} : {t}</span>
      {/each}
    </div>
  {/if}
  {#if p.arbitre}
    <div class="arb">
      Arbitre : {m.pv} / {m.pvMax} PV · CR {valeur(p, m).cr}{def.fixe ? '' : ` · attaque +${base(p.reglages.niveau).atk}`} · résiste {def.res.join(', ') || 'rien'} · faible {def.vul.join(', ') || 'rien'} · insensible {def.imm.join(', ') || 'rien'}
    </div>
  {/if}
  {#if m.msg}<div class="msg">{m.msg}</div>{/if}

  {#if vivant(m)}
    {#each def.traits ?? [] as trait}
      <p class="trait"><b>En permanence.</b> {trait}</p>
    {/each}
    <div class="row">
      <button class="btn grow" class:l={!aJoue} onclick={() => agir((q) => A.tourMonstre(q, m.id))}>{aJoue ? 'Rejouer un tour' : 'Jouer son tour'}</button>
      <span class="meta">{tpr > 1 ? `${m.joue} / ${tpr} tours ce round` : aJoue ? 'A joué ce round' : 'Pas encore joué'}</span>
    </div>
    {#if m.dernier}<Lignes lignes={m.dernier} touches={touches(false)} />{/if}
    <div class="row">
      <span class="meta">Réaction : {m.reaction ? 'utilisée ce round' : 'disponible'}</span>
      {#if frappeDePres}<button class="btn s" disabled={m.reaction} onclick={() => agir((q) => A.opportunite(q, m.id))}>Attaque d'opportunité</button>{/if}
    </div>
    {#if def.bouclier}
      <div class="row">
        <input class="grow" type="number" inputmode="numeric" placeholder="Jet d'attaque qui le touche" aria-label="Jet d'attaque qui touche {m.label}" bind:value={attaque} />
        <button class="btn s" onclick={toucher}>Il réagit ?</button>
      </div>
    {/if}
    {#if m.reac}
      <div class="lab">Sa réaction</div>
      <Lignes lignes={m.reac} touches={touches(true)} />
    {/if}
    <div class="row">
      <input class="grow" type="number" inputmode="numeric" min="0" placeholder="Dégâts" aria-label="Dégâts infligés à {m.label}" bind:value={montant} />
      <select class="grow" aria-label="Type de dégâts" bind:value={type}>
        <option value="">Type (facultatif)</option>
        {#each TYPES_DEGATS as t}<option>{t}</option>{/each}
      </select>
      <button class="btn p" onclick={() => infliger()}>Infliger</button>
    </div>
    {#if persos.length}
      <div class="row">
        <span class="meta">{auteur ? `Noté pour ${auteur.nom}.` : 'Personne de désigné : ces dégâts ne seront attribués à personne.'}</span>
        {#if A.attaqueEnCours(p)}<button class="btn s" onclick={() => infliger(true)}>Même attaque que la précédente</button>{/if}
      </div>
    {/if}
    <details>
      <summary>Sauvegardes, options</summary>
      <div class="in">
        <div>
          <div class="lab">Il fait une sauvegarde</div>
          <div class="sv">
            {#each CARACS as [c, nom]}<button class="btn s" onclick={() => agir((q) => A.jetSauvegarde(q, m.id, c))}>{nom}</button>{/each}
          </div>
        </div>
        <input value={m.note} placeholder="Note : à terre, concentré sur lui, marqué…" aria-label="Note sur {m.label}" onchange={(e) => agir((q) => A.noter(q, m.id, e.currentTarget.value))} />
        <div class="row">
          {#if m.conc}<button class="btn s" onclick={() => agir((q) => A.finConcentration(q, m.id))}>Son sort a pris fin</button>{/if}
          <button class="btn s" onclick={() => agir((q) => A.basculerReaction(q, m.id))}>{m.reaction ? 'Lui rendre sa réaction' : 'Il a utilisé sa réaction'}</button>
          <button class="btn s" onclick={soigner}>Soigner du montant saisi</button>
          <button class="btn s d" onclick={() => agir((q) => A.horsCombat(q, m.id))}>Mettre hors de combat</button>
          <button class="btn s" onclick={() => agir((q) => A.retirer(q, m.id))}>Retirer du combat</button>
        </div>
      </div>
    </details>
  {/if}
</article>

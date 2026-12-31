<script lang="ts">
  import { themeDe } from '../contenu';
  import { piecesDuRite } from '../moteur/partie';
  import { agir, quitter } from '../lib/partie.svelte';
  import { bilan, type EtatBilan } from '../moteur/bilan';
  import * as A from '../moteur/partie';
  import type { Partie } from '../moteur/types';
  import Butin from './Butin.svelte';
  import Stats from './Stats.svelte';

  let { p }: { p: Partie } = $props();
  const b = $derived(bilan(p));
  const n = $derived(p.reglages.n);
  let demandeEffacer = $state(false);

  const fr = (x: number) => x.toLocaleString('fr-FR');
  const parPj = (x: number) => fr(Math.floor(x / n));
  const VU: Record<EtatBilan, string> = { vaincu: 'mis hors de combat', parti: 'retiré du combat', debout: 'encore debout' };
  const ecart = $derived(b.nbRencontres - b.nbVaincus);
  const rite = $derived(piecesDuRite(p));
  const R = $derived(themeDe(p).rite);
</script>

<section class="card">
  <h2>Bilan de la descente</h2>
  <p class="meta">
    {b.sallesExplorees} salles explorées sur {b.salles} · {p.gagne ? 'donjon terminé' : 'donjon quitté avant la fin'} · {n} PJ niveau {p.reglages.niveau}
  </p>
  {#if R}
    {#if p.rite}
      <h3>Le rite</h3>
      <p class="read">{p.rite.texte}</p>
    {:else}
      <p class="meta">Le rite n'a pas été accompli{rite.prises.length ? ` : ce que vous emportez du ${R.quoi} ne vivra pas longtemps loin du temple` : ''}.</p>
    {/if}
    <h3>Après votre passage</h3>
    <p class="read">{R.dehors[p.rite?.issue ?? 'echec']}</p>
  {/if}
  {#if p.echosSortie?.length}
    <h3>En sortant</h3>
    {#each p.echosSortie as e}<p class="read">{e}</p>{/each}
  {/if}
  <div class="tiles">
    <div class="tile fort">
      <div class="lab">XP des ennemis vaincus</div>
      <div class="num">{fr(b.xpVaincus)}</div>
      <div class="meta">{parPj(b.xpVaincus)} par PJ · {b.nbVaincus} ennemis</div>
    </div>
    <div class="tile">
      <div class="lab">XP de tous les ennemis rencontrés</div>
      <div class="num">{fr(b.xpRencontres)}</div>
      <div class="meta">{parPj(b.xpRencontres)} par PJ · {b.nbRencontres} ennemis</div>
    </div>
  </div>
  {#if !b.nbRencontres}
    <p>Aucun ennemi rencontré.</p>
  {:else if ecart > 0}
    <p class="flash">
      {ecart === 1
        ? "Un ennemi rencontré ne compte pas comme vaincu. Si vous l'avez bien battu, cochez-le ci-dessous : le total suit."
        : `${ecart} ennemis rencontrés ne comptent pas comme vaincus. Si vous les avez bien battus, cochez-les ci-dessous : le total suit.`}
    </p>
  {:else}
    <p class="meta">Tous les ennemis rencontrés comptent comme vaincus. Décochez ceux que vous avez fuis ou évités.</p>
  {/if}
  <p class="meta">Les monstres repris du SRD ont leur CR officiel. Pour les autres, propres à ce donjon, il est estimé d'après leurs chiffres, par la méthode du Dungeon Master's Guide.</p>
</section>

{#each b.combats as c (c.salle)}
  <section class="card">
    <div class="row">
      <h3 class="pousse">{c.nom}</h3>
      <span class="meta">{fr(c.xpVaincus)} / {fr(c.xpRencontres)} XP</span>
    </div>
    <ul class="compte">
      {#each c.monstres as m (m.id)}
        <li>
          <label>
            <input type="checkbox" checked={m.compte} onchange={(e) => agir((q) => A.compter(q, c.salle, m.id, e.currentTarget.checked))} />
            <span class="tok">{m.label}</span>
            <span class="qui"><b>{m.nom}</b><span class="meta">CR {m.cr} · {fr(m.xp)} XP · {VU[m.etat]}</span></span>
          </label>
        </li>
      {/each}
    </ul>
    <div class="row">
      <button class="btn s" onclick={() => agir((q) => A.compterSalle(q, c.salle, true))}>Tous vaincus</button>
      <button class="btn s" onclick={() => agir((q) => A.compterSalle(q, c.salle, false))}>Aucun</button>
    </div>
  </section>
{/each}

<Stats {p} />

<Butin {p} />

{#if b.tresorsLaisses}
  <p class="meta">{b.tresorsLaisses === 1 ? 'Il restait un trésor dans le donjon, que vous n’avez pas ramassé.' : `Il restait ${b.tresorsLaisses} trésors dans le donjon, que vous n'avez pas ramassés.`} Les objets « à tirer » se tirent dans le Dungeon Master's Guide, sur la table et à la rareté indiquées.</p>
{:else}
  <p class="meta">Vous avez ramassé tous les trésors du donjon. Les objets « à tirer » se tirent dans le Dungeon Master's Guide, sur la table et à la rareté indiquées.</p>
{/if}

<section class="card">
  <div class="row">
    <button class="btn p grow" onclick={() => agir(A.revenir)}>Revenir dans le donjon</button>
    <button class="btn d" onclick={() => (demandeEffacer = true)}>Effacer cette partie</button>
  </div>
  {#if demandeEffacer}
    <div class="flash">
      Effacer cette partie et revenir à la préparation ? Notez vos XP et votre butin avant : ils ne seront pas conservés.
      <div class="row">
        <button class="btn d" onclick={quitter}>Oui, effacer</button>
        <button class="btn" onclick={() => (demandeEffacer = false)}>Non, garder</button>
      </div>
    </div>
  {/if}
</section>

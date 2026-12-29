<script lang="ts">
  import { themeDe } from '../contenu';
  import { resume, statistiques, texteAttaque, texteTour, type StatsPerso } from '../moteur/stats';
  import type { Partie } from '../moteur/types';

  let { p }: { p: Partie } = $props();
  const s = $derived(statistiques(p));
  const tous = $derived<StatsPerso[]>([...s.persos, ...(s.anonyme ? [s.anonyme] : [])]);
  let copie = $state('');

  const nombre = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','));
  async function copier() {
    try {
      await navigator.clipboard.writeText(resume(p, themeDe(p).titre));
      copie = 'Résumé copié.';
    } catch {
      copie = "La copie n'a pas marché sur cet appareil.";
    }
  }
</script>

{#if s.persos.length}
  <section class="card">
    <div class="row">
      <h2 class="pousse">Statistiques des personnages</h2>
      <button class="btn s" onclick={copier}>Copier le résumé</button>
    </div>
    {#if copie}<p class="meta" role="status">{copie}</p>{/if}
    <p class="meta">
      {s.tours} tour{s.tours > 1 ? 's' : ''} de combat · {s.degats} dégâts infligés par le groupe. Une attaque regroupe tous les dégâts d'un même coup ; les dégâts comptés sont ceux que l'ennemi a encaissés, résistances et points faibles compris.
    </p>
    {#each tous as x (x.id)}
      <div class="perso">
        <div class="row">
          <h3 class="pousse">{x.nom}{#if x.joueur}&nbsp;<span class="meta">{x.joueur}</span>{/if}</h3>
          <span class="meta">{Math.round(x.part * 100)} % des dégâts du groupe</span>
        </div>
        <div class="tiles serre">
          <div class="tile"><div class="lab">Dégâts infligés</div><div class="num">{x.degats}</div><div class="meta">{x.attaques} attaque{x.attaques > 1 ? 's' : ''} · {nombre(x.parAttaque)} par attaque</div></div>
          <div class="tile"><div class="lab">Max de dégâts en un tour</div><div class="num">{x.meilleurTour?.total ?? 0}</div><div class="meta">{x.meilleurTour ? `combat ${x.meilleurTour.combat}, tour ${x.meilleurTour.round}` : ''}</div></div>
          <div class="tile"><div class="lab">Dégâts subis</div><div class="num">{x.subis}</div><div class="meta">{x.ko ? `tombé à 0 PV ${x.ko} fois` : 'jamais tombé'}</div></div>
          <div class="tile"><div class="lab">Soins donnés</div><div class="num">{x.soins}</div></div>
          <div class="tile"><div class="lab">Ennemis tués</div><div class="num">{x.tues}</div><div class="meta">{x.plusFort ? `le plus fort : ${x.plusFort.nom}, CR ${x.plusFort.cr}` : ''}</div></div>
        </div>
        {#if x.meilleureAttaque}
          <p class="meta">
            <b>Meilleure attaque :</b> {x.meilleureAttaque.total} ({texteAttaque(x.meilleureAttaque)}), combat {x.meilleureAttaque.combat}, tour {x.meilleureAttaque.round}.
          </p>
        {/if}
        {#if x.detail.length}
          <details>
            <summary>Détail tour par tour</summary>
            <ul class="tours">
              {#each x.detail as t}<li>{texteTour(t)}</li>{/each}
            </ul>
          </details>
        {/if}
      </div>
    {/each}
  </section>
{/if}

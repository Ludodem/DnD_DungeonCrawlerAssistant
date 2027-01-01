<script lang="ts">
  import { INDICE } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { estEscalier, nomEtage, nomSortie, SORTIES } from '../moteur/generation';
  import { aller, cachee, forcerPorte, passagesCaches, revelerPassage, salleDevinee } from '../moteur/partie';
  import type { Dir, Partie, Salle } from '../moteur/types';
  import Test from './Test.svelte';

  let { p, salle }: { p: Partie; salle: Salle } = $props();
  /** La porte verrouillée devant laquelle le groupe hésite. */
  let verrou = $state<Dir | null>(null);
  const L = $derived(p.reglages.niveau);
  const maj = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  /** « Porte nord », « Escalier qui monte ». */
  const titre = (k: Dir) => maj(nomSortie(k).replace(/^(la |l')/, ''));
  const sorties = $derived(SORTIES.filter((k) => salle.portes[k] && !cachee(salle.portes[k])).map((k) => ({ k, porte: salle.portes[k]!, cible: p.salles[salle.portes[k]!.vers] })));

  function passer(k: Dir) {
    if (salle.portes[k]!.verrou && !p.clef) {
      verrou = k;
      return;
    }
    verrou = null;
    agir((q) => void aller(q, k));
    scrollTo(0, 0);
  }
  function ouverte() {
    const k = verrou;
    verrou = null;
    if (!k) return;
    agir((q) => forcerPorte(q, k));
    scrollTo(0, 0);
  }
</script>

<section class="card">
  <h3>Sorties</h3>
  {#if verrou && salle.portes[verrou]}
    <div class="flash">
      {maj(nomSortie(verrou))} est verrouillée.
      {#key `${salle.id}${verrou}`}
        <Test nom="Crocheter (outils de voleur)" dd={12 + Math.floor(L / 3)} arbitre={p.arbitre} />
        <Test nom="La forcer (Force)" dd={15 + Math.floor(L / 3)} arbitre={p.arbitre} />
      {/key}
      <div class="row">
        <button class="btn p" onclick={ouverte}>Elle est ouverte, on passe</button>
        <button class="btn" onclick={() => (verrou = null)}>On la laisse</button>
      </div>
    </div>
  {/if}
  <div class="exits">
    {#each sorties as s (s.k)}
      <button class="btn" onclick={() => passer(s.k)}>
        {titre(s.k)}{s.porte.verrou ? ' · verrouillée' : ''}{s.porte.secret ? ' · passage dérobé' : ''}
        <small>{estEscalier(s.k) ? `${nomEtage(p, s.cible.etage ?? 0)} · ` : ''}{s.cible.exploree ? `Retour : ${s.cible.nom}` : salleDevinee(p, s.cible) ? `Inconnu, le plan indique : ${INDICE[s.cible.genre]}${s.cible.piece ? ', un lieu béni' : ''}` : 'Inconnu'}{s.cible.exploree && s.cible.piece && !s.cible.piece.prise ? ' · lieu béni pas encore cueilli' : ''}</small>
      </button>
    {/each}
  </div>
  {#if p.arbitre}
    {#each passagesCaches(salle) as k (k)}
      <div class="row"><button class="btn s" onclick={() => agir((q) => revelerPassage(q, k))}>Arbitre : révéler le passage dérobé ({nomSortie(k).replace(/^(la |l')/, '')})</button></div>
    {/each}
  {/if}
  {#if salle.combat && !salle.combat.fini}
    <p class="meta">Le combat n'est pas fini. Sortir revient à fuir : les ennemis vous attendront ici.</p>
  {/if}
</section>

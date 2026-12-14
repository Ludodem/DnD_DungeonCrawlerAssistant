<script lang="ts">
  import { INDICE } from '../contenu';
  import { agir } from '../lib/partie.svelte';
  import { DIRS, ORDRE_DIRS } from '../moteur/generation';
  import { aller, forcerPorte } from '../moteur/partie';
  import type { Dir, Partie, Salle } from '../moteur/types';

  let { p, salle }: { p: Partie; salle: Salle } = $props();
  /** La porte verrouillée devant laquelle le groupe hésite. */
  let verrou = $state<Dir | null>(null);
  const L = $derived(p.reglages.niveau);
  const sorties = $derived(ORDRE_DIRS.filter((k) => salle.portes[k]).map((k) => ({ k, porte: salle.portes[k]!, cible: p.salles[salle.portes[k]!.vers] })));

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
      La porte {DIRS[verrou].nom} est verrouillée. Crochetage (outils de voleur) DD {12 + Math.floor(L / 3)}, ou la forcer (Force) DD {15 + Math.floor(L / 3)}.
      <div class="row">
        <button class="btn p" onclick={ouverte}>Elle est ouverte, on passe</button>
        <button class="btn" onclick={() => (verrou = null)}>On la laisse</button>
      </div>
    </div>
  {/if}
  <div class="exits">
    {#each sorties as s (s.k)}
      <button class="btn" onclick={() => passer(s.k)}>
        Porte {DIRS[s.k].nom}{s.porte.verrou ? ' · verrouillée' : ''}
        <small>{s.cible.exploree ? `Retour : ${s.cible.nom}` : p.plan ? `Inconnu, le plan indique : ${INDICE[s.cible.genre]}` : 'Inconnu'}</small>
      </button>
    {/each}
  </div>
  {#if salle.combat && !salle.combat.fini}
    <p class="meta">Le combat n'est pas fini. Sortir revient à fuir : les ennemis vous attendront ici.</p>
  {/if}
</section>

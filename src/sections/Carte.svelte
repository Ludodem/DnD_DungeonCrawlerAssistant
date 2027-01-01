<script lang="ts">
  import { INDICE } from '../contenu';
  import { DIFF } from '../moteur/echelle';
  import { nomEtage } from '../moteur/generation';
  import { cachee, salleDevinee } from '../moteur/partie';
  import Self from './Carte.svelte';
  import type { Partie, Salle } from '../moteur/types';

  /* `grand` : la carte en pleine page, tous les niveaux connus l'un sous l'autre, pour la regarder à plusieurs. */
  let { p, grand = false }: { p: Partie; grand?: boolean } = $props();
  let fenetre = $state<HTMLDialogElement>();
  let ouverte = $state(false);

  /*
   * La carte, un niveau à la fois : les salles visitées, et en pointillé celles qu'on devine derrière une porte
   * ou au bout d'un escalier connus. On passe d'un niveau à l'autre par les boutons du dessus.
   */
  const cl = 64;
  const ch = 40;
  const g = 16;
  const nl = $derived(Math.max(...p.salles.map((s) => s.x)) + 1);
  const nh = $derived(Math.max(...p.salles.map((s) => s.y)) + 1);
  const L = $derived(Math.max(4, nl) * cl + (Math.max(4, nl) + 1) * g);
  const H = $derived(nh * ch + (nh + 1) * g);
  const marge = $derived((L - (nl * cl + (nl + 1) * g)) / 2);
  /* Une carte large est réduite pour tenir à l'écran : le texte grossit d'autant, et on n'écrit plus que le numéro. */
  const large = $derived(nl > 5);
  const echelle = $derived(Math.max(1, L / 400));
  const cx = (s: Salle) => marge + g + s.x * (cl + g) + cl / 2;
  const cy = (s: Salle) => g + s.y * (ch + g) + ch / 2;
  const etageDe = (s: Salle) => s.etage ?? 0;

  const ici = $derived(etageDe(p.salles[p.ici]));
  /** Le niveau que la table regarde, si ce n'est pas celui où elle se trouve. */
  let regarde = $state<number | null>(null);
  let dernier = -1;
  // On change de niveau : la carte suit.
  $effect(() => {
    if (ici !== dernier) regarde = null;
    dernier = ici;
  });
  const etage = $derived(regarde ?? ici);

  const connues = $derived.by(() => {
    const vues = new Set<number>();
    for (const s of p.salles) {
      if (s.exploree) {
        vues.add(s.id);
        // Une salle derrière un passage dérobé reste invisible tant qu'on ne l'a pas trouvé.
        for (const porte of Object.values(s.portes)) if (!cachee(porte)) vues.add(porte.vers);
      } else if (salleDevinee(p, s)) vues.add(s.id);
    }
    return p.salles.filter((s) => vues.has(s.id));
  });
  const etages = $derived([...new Set([ici, ...connues.map(etageDe)])].sort((a, b) => a - b));
  const visiblesDe = (e: number) => connues.filter((s) => etageDe(s) === e);
  const passagesDe = (e: number) => {
    const out: { a: Salle; b: Salle; verrou: boolean; secret: boolean }[] = [];
    for (const a of visiblesDe(e))
      for (const porte of Object.values(a.portes)) {
        const b = p.salles[porte.vers];
        if (a.id < b.id && !cachee(porte) && etageDe(b) === e && (a.exploree || b.exploree || salleDevinee(p, a))) out.push({ a, b, verrou: porte.verrou, secret: !!porte.secret });
      }
    return out;
  };
  /** En grand, sous chaque niveau : le numéro et le nom des salles visitées, pour se dire où l'on retourne. */
  const visitees = (e: number) => visiblesDe(e).filter((s) => s.exploree).sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0));
  /**
   * Ce que le dessin d'un niveau montre. Dans la fiche : toute la grille du donjon, pour que rien ne bouge d'un
   * niveau à l'autre. En grand : seulement les salles connues de ce niveau, au plus près, pour qu'elles soient lisibles de loin.
   */
  function cadre(e: number): { x: number; y: number; w: number; h: number; k: number } {
    const vues = visiblesDe(e);
    if (!grand || !vues.length) return { x: 0, y: 0, w: L, h: H, k: echelle };
    const xs = vues.map(cx);
    const ys = vues.map(cy);
    let [x, w] = [Math.min(...xs) - cl / 2 - g, Math.max(...xs) - Math.min(...xs) + cl + 2 * g];
    const [y, h] = [Math.min(...ys) - ch / 2 - g, Math.max(...ys) - Math.min(...ys) + ch + 2 * g];
    // Pas moins de quatre colonnes de large : deux salles seules ne remplissent pas tout l'écran.
    const mini = 4 * cl + 5 * g;
    if (w < mini) [x, w] = [x - (mini - w) / 2, mini];
    return { x, y, w, h, k: Math.max(1, w / 400) };
  }
  function agrandir() {
    ouverte = true;
    fenetre?.showModal();
  }
  /** Les escaliers d'une salle, si le groupe les connaît : il y est entré, ou il tient le plan. */
  const escaliers = (s: Salle) => (s.exploree || salleDevinee(p, s) ? `${s.portes.H ? '▲' : ''}${s.portes.B ? '▼' : ''}` : '');
  const c = $derived(p.reglages);
</script>

{#snippet niveau(e: number)}
  {@const v = cadre(e)}
  <svg viewBox="{v.x} {v.y} {v.w} {v.h}" style="--k: {v.k}" role="img" aria-label="Carte des salles découvertes, {nomEtage(p, e)}">
    {#each passagesDe(e) as t}
      <line class={t.verrou ? 'mlk' : 'ml'} class:msec={t.secret} x1={cx(t.a)} y1={cy(t.a)} x2={cx(t.b)} y2={cy(t.b)} />
    {/each}
    {#each visiblesDe(e) as s (s.id)}
      <rect class={s.id === p.ici ? 'mc' : s.exploree ? 'mr' : 'mu'} x={cx(s) - cl / 2} y={cy(s) - ch / 2} width={cl} height={ch} rx="5" />
      <text class={s.exploree ? 'mx' : 'mxu'} x={cx(s)} y={cy(s) + 3}>{s.exploree ? (s.id === p.ici ? (grand ? `${s.ordre} · ici` : 'ici') : large || grand ? s.ordre : `salle ${s.ordre}`) : salleDevinee(p, s) ? INDICE[s.genre] : '?'}</text>
      {#if s.piece && !s.piece.prise && (s.exploree || salleDevinee(p, s))}<text class="me" class:ici={s.id === p.ici} style="text-anchor:start" x={cx(s) - cl / 2 + 5} y={cy(s) - ch / 2 + 13}>❖</text>{/if}
      {#if escaliers(s)}<text class="me" class:ici={s.id === p.ici} x={cx(s) + cl / 2 - 5} y={cy(s) - ch / 2 + 13}>{escaliers(s)}</text>{/if}
    {/each}
  </svg>
{/snippet}

{#snippet legende()}
  <div class="legend">
    <span><i style="background:var(--lamp)"></i>Vous êtes ici</span>
    <span><i style="border:1.5px dashed var(--muted)"></i>Pas encore visitée</span>
    <span><i style="border-top:2px dashed var(--bad);height:0;border-radius:0"></i>Passage verrouillé</span>
    {#if p.salles.some((s) => s.portes.H || s.portes.B)}<span>▲ ▼ Escalier vers un autre niveau</span>{/if}
    {#if p.salles.some((s) => s.piece)}<span>❖ Lieu béni, pas encore cueilli</span>{/if}
  </div>
{/snippet}

{#if grand}
  {#each etages as e (e)}
    <section class="niveau-grand">
      <h3>{nomEtage(p, e)}{e === ici ? ' · vous êtes ici' : ''}</h3>
      {@render niveau(e)}
      {#if visitees(e).length}
        <ol class="salles-vues">
          {#each visitees(e) as s (s.id)}<li class:ici={s.id === p.ici}><b>{s.ordre}</b> {s.nom}</li>{/each}
        </ol>
      {/if}
    </section>
  {/each}
  {@render legende()}
{:else}
<section class="card sec mini">
  <div class="row">
    <h3 class="pousse">Carte</h3>
    <span class="meta">{c.n} PJ niveau {c.niveau} · {DIFF[c.difficulte].nom} · graine {c.graine}</span>
  </div>
  {#if etages.length > 1}
    <div class="row niveaux" role="group" aria-label="Niveau affiché">
      {#each etages as e (e)}
        <button class="btn s" class:p={e === etage} aria-pressed={e === etage} onclick={() => (regarde = e)}>{nomEtage(p, e)}{e === ici ? ' · ici' : ''}</button>
      {/each}
    </div>
  {:else}
    <p class="meta">{nomEtage(p, etage)}</p>
  {/if}
  {@render niveau(etage)}
  {@render legende()}
  <div class="row"><button class="btn" onclick={agrandir}>Voir la carte en grand</button></div>
</section>
<dialog class="grande-carte" bind:this={fenetre} onclose={() => (ouverte = false)} aria-label="Carte du donjon en pleine page">
  {#if ouverte}
    <div class="tete-carte">
      <h2>Carte du donjon</h2>
      <button class="btn p" onclick={() => fenetre?.close()}>Fermer</button>
    </div>
    <Self {p} grand />
  {/if}
</dialog>
{/if}

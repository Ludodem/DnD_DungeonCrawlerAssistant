<script lang="ts">
  import { INDICE } from '../contenu';
  import { DIFF } from '../moteur/echelle';
  import { nomEtage } from '../moteur/generation';
  import { salleDevinee } from '../moteur/partie';
  import type { Partie, Salle } from '../moteur/types';

  let { p }: { p: Partie } = $props();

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
        for (const porte of Object.values(s.portes)) vues.add(porte.vers);
      } else if (salleDevinee(p, s)) vues.add(s.id);
    }
    return p.salles.filter((s) => vues.has(s.id));
  });
  const etages = $derived([...new Set([ici, ...connues.map(etageDe)])].sort((a, b) => a - b));
  const visibles = $derived(connues.filter((s) => etageDe(s) === etage));
  const passages = $derived.by(() => {
    const out: { a: Salle; b: Salle; verrou: boolean }[] = [];
    for (const a of visibles)
      for (const porte of Object.values(a.portes)) {
        const b = p.salles[porte.vers];
        if (a.id < b.id && etageDe(b) === etage && (a.exploree || b.exploree || salleDevinee(p, a))) out.push({ a, b, verrou: porte.verrou });
      }
    return out;
  });
  /** Les escaliers d'une salle, si le groupe les connaît : il y est entré, ou il tient le plan. */
  const escaliers = (s: Salle) => (s.exploree || salleDevinee(p, s) ? `${s.portes.H ? '▲' : ''}${s.portes.B ? '▼' : ''}` : '');
  const c = $derived(p.reglages);
</script>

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
  <svg viewBox="0 0 {L} {H}" style="--k: {echelle}" role="img" aria-label="Carte des salles découvertes, {nomEtage(p, etage)}">
    {#each passages as t}
      <line class={t.verrou ? 'mlk' : 'ml'} x1={cx(t.a)} y1={cy(t.a)} x2={cx(t.b)} y2={cy(t.b)} />
    {/each}
    {#each visibles as s (s.id)}
      <rect class={s.id === p.ici ? 'mc' : s.exploree ? 'mr' : 'mu'} x={cx(s) - cl / 2} y={cy(s) - ch / 2} width={cl} height={ch} rx="5" />
      <text class={s.exploree ? 'mx' : 'mxu'} x={cx(s)} y={cy(s) + 3}>{s.exploree ? (s.id === p.ici ? 'ici' : large ? s.ordre : `salle ${s.ordre}`) : salleDevinee(p, s) ? INDICE[s.genre] : '?'}</text>
      {#if s.piece && !s.piece.prise && (s.exploree || salleDevinee(p, s))}<text class="me" class:ici={s.id === p.ici} style="text-anchor:start" x={cx(s) - cl / 2 + 5} y={cy(s) - ch / 2 + 13}>❖</text>{/if}
      {#if escaliers(s)}<text class="me" class:ici={s.id === p.ici} x={cx(s) + cl / 2 - 5} y={cy(s) - ch / 2 + 13}>{escaliers(s)}</text>{/if}
    {/each}
  </svg>
  <div class="legend">
    <span><i style="background:var(--lamp)"></i>Vous êtes ici</span>
    <span><i style="border:1.5px dashed var(--muted)"></i>Pas encore visitée</span>
    <span><i style="border-top:2px dashed var(--bad);height:0;border-radius:0"></i>Passage verrouillé</span>
    {#if p.salles.some((s) => s.portes.H || s.portes.B)}<span>▲ ▼ Escalier vers un autre niveau</span>{/if}
    {#if p.salles.some((s) => s.piece)}<span>❖ Lieu béni, pas encore cueilli</span>{/if}
  </div>
</section>

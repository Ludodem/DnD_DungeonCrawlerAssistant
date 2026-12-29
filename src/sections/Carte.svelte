<script lang="ts">
  import { INDICE } from '../contenu';
  import { DIFF } from '../moteur/echelle';
  import type { Partie, Salle } from '../moteur/types';

  let { p }: { p: Partie } = $props();

  /* La carte : les salles visitées, et en pointillé celles qu'on devine derrière une porte connue. */
  const cl = 64;
  const ch = 40;
  const g = 16;
  const L = 4 * cl + 5 * g;
  const H = 3 * ch + 4 * g;
  const cx = (s: Salle) => g + s.x * (cl + g) + cl / 2;
  const cy = (s: Salle) => g + s.y * (ch + g) + ch / 2;

  const visibles = $derived.by(() => {
    const vues = new Set<number>();
    for (const s of p.salles) {
      if (s.exploree) {
        vues.add(s.id);
        for (const porte of Object.values(s.portes)) vues.add(porte.vers);
      } else if (p.plan) vues.add(s.id);
    }
    return p.salles.filter((s) => vues.has(s.id));
  });
  const passages = $derived.by(() => {
    const out: { a: Salle; b: Salle; verrou: boolean }[] = [];
    for (const a of p.salles)
      for (const porte of Object.values(a.portes)) {
        const b = p.salles[porte.vers];
        if (a.id < b.id && (a.exploree || b.exploree || p.plan)) out.push({ a, b, verrou: porte.verrou });
      }
    return out;
  });
  const c = $derived(p.reglages);
</script>

<section class="card sec mini">
  <div class="row">
    <h3 class="pousse">Carte</h3>
    <span class="meta">{c.n} PJ niveau {c.niveau} · {DIFF[c.difficulte].nom} · graine {c.graine}</span>
  </div>
  <svg viewBox="0 0 {L} {H}" role="img" aria-label="Carte des salles découvertes">
    {#each passages as t}
      <line class={t.verrou ? 'mlk' : 'ml'} x1={cx(t.a)} y1={cy(t.a)} x2={cx(t.b)} y2={cy(t.b)} />
    {/each}
    {#each visibles as s (s.id)}
      <rect class={s.id === p.ici ? 'mc' : s.exploree ? 'mr' : 'mu'} x={cx(s) - cl / 2} y={cy(s) - ch / 2} width={cl} height={ch} rx="5" />
      <text class={s.exploree ? 'mx' : 'mxu'} x={cx(s)} y={cy(s) + 3}>{s.exploree ? (s.id === p.ici ? 'ici' : `salle ${s.ordre}`) : p.plan ? INDICE[s.genre] : '?'}</text>
    {/each}
  </svg>
  <div class="legend">
    <span><i style="background:var(--lamp)"></i>Vous êtes ici</span>
    <span><i style="border:1.5px dashed var(--muted)"></i>Pas encore visitée</span>
    <span><i style="border-top:2px dashed var(--bad);height:0;border-radius:0"></i>Passage verrouillé</span>
  </div>
</section>

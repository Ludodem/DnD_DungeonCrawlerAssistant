<script lang="ts">
  import { couleurPion } from '../lib/couleurs';
  import { metres } from '../lib/format';
  import { vivant } from '../moteur/combat';
  import type { Dir, Partie, Salle } from '../moteur/types';

  let { p, salle }: { p: Partie; salle: Salle } = $props();

  /* Le plan à recopier sur la grille : une case fait 24 unités, avec une marge pour les repères. */
  const c = 24;
  const m = 20;
  const L = $derived(salle.l * c + m * 2);
  const H = $derived(salle.h * c + m * 2);

  function cadre(dir: Dir, pos: number) {
    if (dir === 'N') return { x: m + pos * c, y: m - 7, w: c, h: 14 };
    if (dir === 'S') return { x: m + pos * c, y: m + salle.h * c - 7, w: c, h: 14 };
    if (dir === 'O') return { x: m - 7, y: m + pos * c, w: 14, h: c };
    return { x: m + salle.l * c - 7, y: m + pos * c, w: 14, h: c };
  }
  const portes = $derived([
    ...(Object.keys(salle.portes) as Dir[]).map((k) => ({ ...cadre(k, salle.portes[k]!.pos), nom: k as string, entree: p.depuis === k })),
    ...(salle.entree ? [{ ...cadre(salle.entree.dir, salle.entree.pos), nom: '↓', entree: !p.depuis }] : []),
  ]);
  const pions = $derived(salle.combat && !salle.combat.fini && salle.combat.round === 1 ? salle.combat.monstres.filter((x) => x.pos && vivant(x)) : []);
  const colonnes = $derived(Array.from({ length: salle.l }, (_, i) => i));
  const lignes = $derived(Array.from({ length: salle.h }, (_, i) => i));
  const escaliers = $derived(salle.zones.flatMap((z) => z.escaliers));
</script>

<svg viewBox="0 0 {L} {H}" role="img" aria-label="Plan de la salle, {salle.l} cases sur {salle.h}">
  <rect class="fl" x={m} y={m} width={salle.l * c} height={salle.h * c} />
  {#each salle.zones as z}
    <rect class={z.t === 'haut' ? 'zh' : 'zb'} x={m + z.x * c} y={m + z.y * c} width={z.l * c} height={z.h * c} />
  {/each}
  {#each salle.decors as d}
    {@const x = m + d.x * c}
    {@const y = m + d.y * c}
    {#if d.t === 'obstacle'}
      <rect class="fp" x={x + 2} y={y + 2} width={c - 4} height={c - 4} rx="5" />
    {:else if d.t === 'abri'}
      <rect class="fw" x={x + 3} y={y + 6} width={c - 6} height={c - 12} rx="2" />
    {:else if d.t === 'danger'}
      <rect class="fd" {x} {y} width={c} height={c} />
      <path class="fdx" d="M{x + 6} {y + 6}l12 12M{x + 18} {y + 6}l-12 12" />
    {:else}
      <rect class="fe" {x} {y} width={c} height={c} />
    {/if}
  {/each}
  {#each colonnes as i}
    {#if i > 0}<line class="gl" x1={m + i * c} y1={m} x2={m + i * c} y2={m + salle.h * c} />{/if}
    <text class="ct" x={m + i * c + c / 2} y={H - 6}>{String.fromCharCode(65 + i)}</text>
  {/each}
  {#each lignes as i}
    {#if i > 0}<line class="gl" x1={m} y1={m + i * c} x2={m + salle.l * c} y2={m + i * c} />{/if}
    <text class="ct" x={m / 2} y={m + i * c + c / 2 + 3}>{i + 1}</text>
  {/each}
  {#each salle.zones as z}
    <rect class={z.t === 'haut' ? 'zhb' : 'zbb'} x={m + z.x * c} y={m + z.y * c} width={z.l * c} height={z.h * c} />
    <text class="zt" x={m + z.x * c + 4} y={m + z.y * c + 11}>{z.t === 'haut' ? '▲' : '▼'} {metres(z.hauteur / 1.5)} m</text>
  {/each}
  {#each escaliers as [ex, ey]}
    {@const x = m + ex * c}
    {@const y = m + ey * c}
    <path class="es" d="M{x + 5} {y + 7}h14M{x + 5} {y + 12}h14M{x + 5} {y + 17}h14" />
  {/each}
  <rect class="wl" x={m} y={m} width={salle.l * c} height={salle.h * c} />
  {#each portes as d}
    <rect class={d.entree ? 'de' : 'dr'} x={d.x} y={d.y} width={d.w} height={d.h} rx="2" />
    <text class="dt" x={d.x + d.w / 2} y={d.y + d.h / 2 + 3.5}>{d.nom}</text>
  {/each}
  {#each pions as x (x.id)}
    {@const cx = m + x.pos![0] * c + c / 2}
    {@const cy = m + x.pos![1] * c + c / 2}
    <circle class="mk" style="--pion: {couleurPion(x.label)}" {cx} {cy} r="9.5" />
    <text class="mt" x={cx} y={cy + 3}>{x.label}</text>
  {/each}
</svg>

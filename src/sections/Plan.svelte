<script lang="ts">
  import { couleurPion } from '../lib/couleurs';
  import { metres } from '../lib/format';
  import { decrireCase } from '../lib/legende';
  import { agir } from '../lib/partie.svelte';
  import { vivant, empreinte } from '../moteur/combat';
  import { estMobile, hauteurDe, largeurDe, peutAller } from '../moteur/decor';
  import { caseDePorte, estEscalier } from '../moteur/generation';
  import { deplacerDecor, cachee } from '../moteur/partie';
  import type { Dir, Partie, Salle } from '../moteur/types';

  /* `mobile` : la table a demandé à déplacer les meubles ; ils se font alors glisser d'une case à l'autre. */
  let { p, salle, mobile = false }: { p: Partie; salle: Salle; mobile?: boolean } = $props();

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
    ...(Object.keys(salle.portes) as Dir[]).filter((k) => !estEscalier(k) && !cachee(salle.portes[k])).map((k) => ({ ...cadre(k, salle.portes[k]!.pos), nom: k as string, entree: p.depuis === k })),
    ...(salle.entree ? [{ ...cadre(salle.entree.dir, salle.entree.pos), nom: '↓', entree: !p.depuis }] : []),
  ]);
  /** Les escaliers vers un autre niveau : chacun occupe une case, dans un angle. */
  const niveaux = $derived(
    (Object.keys(salle.portes) as Dir[]).filter(estEscalier).map((k) => {
      const [x, y] = caseDePorte(salle, k, salle.portes[k]!.pos);
      return { x: m + x * c + 2, y: m + y * c + 2, signe: k === 'H' ? '▲' : '▼', entree: p.depuis === k };
    }),
  );
  const pions = $derived(salle.combat && !salle.combat.fini && salle.combat.round === 1 ? salle.combat.monstres.filter((x) => x.pos && vivant(x)) : []);
  const colonnes = $derived(Array.from({ length: salle.l }, (_, i) => i));
  const lignes = $derived(Array.from({ length: salle.h }, (_, i) => i));
  const escaliers = $derived(salle.zones.flatMap((z) => z.escaliers));

  /* Toucher une case ouvre une bulle qui dit ce qui s'y trouve. Elle se referme si on touche ailleurs. */
  let choisie = $state<[number, number] | null>(null);
  let zone = $state<HTMLElement>();
  const bulle = $derived(choisie ? decrireCase(p, salle, choisie[0], choisie[1]) : null);
  // Un autre plan (autre salle) : la bulle n'a plus lieu d'être.
  $effect(() => {
    void salle.id;
    choisie = null;
  });

  /* Le meuble qu'on fait glisser : lequel, par où on le tient, et la case où son coin se poserait. */
  let prise = $state<{ i: number; dx: number; dy: number; x: number; y: number; bouge: boolean } | null>(null);
  let vientDeGlisser = false;
  const posable = $derived(prise ? peutAller(salle, salle.decors[prise.i], prise.x, prise.y) : false);
  function caseSous(e: PointerEvent, svg: SVGSVGElement): [number, number] {
    const r = svg.getBoundingClientRect();
    return [Math.floor((((e.clientX - r.left) / r.width) * L - m) / c), Math.floor((((e.clientY - r.top) / r.height) * H - m) / c)];
  }
  function saisir(e: PointerEvent, i: number) {
    if (!mobile || !estMobile(salle, salle.decors[i])) return;
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const [x, y] = caseSous(e, svg);
    const d = salle.decors[i];
    prise = { i, dx: x - d.x, dy: y - d.y, x: d.x, y: d.y, bouge: false };
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function glisser(e: PointerEvent) {
    if (!prise) return;
    const [x, y] = caseSous(e, e.currentTarget as SVGSVGElement);
    const d = salle.decors[prise.i];
    const nx = Math.min(salle.l - largeurDe(d), Math.max(0, x - prise.dx));
    const ny = Math.min(salle.h - hauteurDe(d), Math.max(0, y - prise.dy));
    if (nx !== prise.x || ny !== prise.y) prise = { ...prise, x: nx, y: ny, bouge: true };
  }
  function lacher() {
    if (!prise) return;
    const { i, x, y, bouge } = prise;
    const ok = posable;
    prise = null;
    if (!bouge) return;
    vientDeGlisser = true;
    if (ok) agir((q) => deplacerDecor(q, i, x, y));
  }

  function toucher(e: MouseEvent) {
    // Le clic qui termine un glisser n'ouvre pas de bulle.
    if (vientDeGlisser) return void (vientDeGlisser = false);
    const svg = e.currentTarget as SVGSVGElement;
    const r = svg.getBoundingClientRect();
    const ux = ((e.clientX - r.left) / r.width) * L - m;
    const uy = ((e.clientY - r.top) / r.height) * H - m;
    // Une porte déborde du mur : un appui juste à côté de la grille vaut pour la case du bord.
    if (ux < -10 || uy < -10 || ux > salle.l * c + 10 || uy > salle.h * c + 10) return void (choisie = null);
    const x = Math.min(salle.l - 1, Math.max(0, Math.floor(ux / c)));
    const y = Math.min(salle.h - 1, Math.max(0, Math.floor(uy / c)));
    choisie = choisie && choisie[0] === x && choisie[1] === y ? null : [x, y];
  }
  function ailleurs(e: Event) {
    if (choisie && zone && !zone.contains(e.target as Node)) choisie = null;
  }
</script>

<svelte:document onpointerdown={ailleurs} onkeydown={(e) => e.key === 'Escape' && (choisie = null)} />

<div class="plan-zone" bind:this={zone}>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<svg
  viewBox="0 0 {L} {H}"
  role="img"
  class:deplace={mobile}
  aria-label="Plan de la salle, {salle.l} cases sur {salle.h}. La légende sous le plan décrit chaque élément."
  onclick={toucher}
  onpointermove={glisser}
  onpointerup={lacher}
  onpointercancel={() => (prise = null)}
>
  <rect class="fl" x={m} y={m} width={salle.l * c} height={salle.h * c} />
  {#each salle.zones as z}
    <rect class={z.t === 'haut' ? 'zh' : 'zb'} x={m + z.x * c} y={m + z.y * c} width={z.l * c} height={z.h * c} />
  {/each}
  {#each salle.decors as d, i}
    {@const x = m + d.x * c}
    {@const y = m + d.y * c}
    {@const w = largeurDe(d) * c}
    {@const h = hauteurDe(d) * c}
    {#if d.t === 'obstacle'}
      <rect class="fp" x={x + 2} y={y + 2} width={w - 4} height={h - 4} rx="5" />
    {:else if d.t === 'abri'}
      {@const mob = mobile && estMobile(salle, d)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <rect class="fw" class:mob class:tenu={prise?.i === i} x={x + 3} y={y + (h > c ? 3 : 6)} width={w - 6} height={h - (h > c ? 6 : 12)} rx="3" onpointerdown={(e) => saisir(e, i)} />
    {:else if d.t === 'danger'}
      <rect class="fd" {x} {y} width={w} height={h} />
      <path class="fdx" d="M{x + 6} {y + 6}l12 12M{x + 18} {y + 6}l-12 12" />
    {:else}
      <rect class="fe" {x} {y} width={w} height={h} />
    {/if}
  {/each}
  {#if prise?.bouge}
    {@const d = salle.decors[prise.i]}
    <rect class="fantome" class:non={!posable} x={m + prise.x * c + 2} y={m + prise.y * c + 2} width={largeurDe(d) * c - 4} height={hauteurDe(d) * c - 4} rx="3" />
  {/if}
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
  {#each niveaux as n}
    <rect class={n.entree ? 'de' : 'dr'} x={n.x} y={n.y} width={c - 4} height={c - 4} rx="4" />
    <text class="dt" x={n.x + (c - 4) / 2} y={n.y + (c - 4) / 2 + 3.5}>{n.signe}</text>
  {/each}
  {#each pions as x (x.id)}
    {@const n = empreinte(x.type)}
    {@const cx = m + x.pos![0] * c + (n * c) / 2}
    {@const cy = m + x.pos![1] * c + (n * c) / 2}
    <!-- Un grand ennemi occupe toutes ses cases : son pion les couvre. -->
    {#if n > 1}<rect class="mk grand" style="--pion: {couleurPion(x.label)}" x={m + x.pos![0] * c + 2} y={m + x.pos![1] * c + 2} width={n * c - 4} height={n * c - 4} rx={c / 2} />{:else}<circle class="mk" style="--pion: {couleurPion(x.label)}" {cx} {cy} r="9.5" />{/if}
    <text class="mt" x={cx} y={cy + 3}>{x.label}</text>
  {/each}
  {#if choisie}<rect class="sel" x={m + choisie[0] * c} y={m + choisie[1] * c} width={c} height={c} />{/if}
</svg>
{#if choisie && bulle}
  {@const gauche = ((m + (choisie[0] + 0.5) * c) / L) * 100}
  {@const enBas = choisie[1] < salle.h / 2}
  <div
    class="bulle"
    class:bas={enBas}
    role="status"
    style="left: {Math.min(78, Math.max(22, gauche))}%; {enBas ? `top: ${((m + (choisie[1] + 1) * c) / H) * 100}%` : `bottom: ${100 - ((m + choisie[1] * c) / H) * 100}%`}"
  >
    <b>{bulle.titre}</b>
    {#each bulle.lignes as l}<p>{l}</p>{/each}
  </div>
{/if}
</div>

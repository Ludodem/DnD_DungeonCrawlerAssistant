<script lang="ts">
  import { GALERIE } from '../lib/galerie';
  import { annulerRecadrage, COTE, enregistrerPortrait, portraitDe, prendreImage, recadrage, retirerPortrait } from '../lib/portraits.svelte';

  /*
   * Le portrait d'un personnage, en deux temps. D'abord l'image : une de la galerie du groupe, ou un fichier de
   * l'appareil. Puis le cadrage : l'image glisse sous un médaillon rond, on zoome à la molette, au curseur ou
   * en pinçant. Ce qu'on voit dans le rond est ce qui sera gardé.
   */
  const VUE = 260;
  const ZOOM_MAX = 4;
  const demande = $derived(recadrage.demande);

  let fenetre = $state<HTMLDialogElement>();
  let image = $state<HTMLImageElement>();
  let largeur = $state(0);
  let hauteur = $state(0);
  let zoom = $state(1);
  /** Décalage du centre de l'image par rapport au centre du médaillon, en pixels d'écran. */
  let dx = $state(0);
  let dy = $state(0);
  let erreur = $state('');

  /** À zoom 1, le petit côté de l'image remplit exactement le médaillon. */
  const echelle = $derived(largeur && hauteur ? (VUE / Math.min(largeur, hauteur)) * zoom : 1);
  const borne = (v: number, cote: number) => {
    const max = Math.max(0, (cote * echelle - VUE) / 2);
    return Math.min(max, Math.max(-max, v));
  };
  /** L'image couvre toujours tout le médaillon : on ne peut pas la faire glisser au-delà de ses bords. */
  function placer(x: number, y: number) {
    dx = borne(x, largeur);
    dy = borne(y, hauteur);
  }
  function zoomer(z: number) {
    const avant = zoom;
    zoom = Math.min(ZOOM_MAX, Math.max(1, z));
    // On zoome autour du centre du médaillon.
    placer((dx * zoom) / avant, (dy * zoom) / avant);
  }

  $effect(() => {
    if (demande && fenetre && !fenetre.open) {
      erreur = '';
      fenetre.showModal();
    }
    if (!demande && fenetre?.open) fenetre.close();
  });

  // Une autre image (ou le retour au choix) : on repart d'un cadrage neuf.
  $effect(() => {
    void demande?.url;
    largeur = hauteur = 0;
    zoom = 1;
  });

  function importer(e: Event & { currentTarget: HTMLInputElement }) {
    const f = e.currentTarget.files?.[0];
    if (f) prendreImage(f);
    e.currentTarget.value = '';
  }
  function retirer() {
    if (demande) retirerPortrait(demande.nom);
    annulerRecadrage();
  }

  function charge() {
    if (!image) return;
    largeur = image.naturalWidth;
    hauteur = image.naturalHeight;
    zoom = 1;
    // Au départ, plutôt le haut de l'image : c'est là qu'est le visage sur un portrait en pied.
    dx = 0;
    dy = Math.max(0, (hauteur * (VUE / Math.min(largeur, hauteur)) - VUE) / 4);
  }

  // Glisser à un doigt ou à la souris, pincer à deux doigts.
  const doigts = new Map<number, { x: number; y: number }>();
  let ecart = 0;
  const distance = () => {
    const [a, b] = [...doigts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  function appui(e: PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (doigts.size === 2) ecart = distance();
  }
  function glisse(e: PointerEvent) {
    const avant = doigts.get(e.pointerId);
    if (!avant) return;
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (doigts.size === 1) placer(dx + e.clientX - avant.x, dy + e.clientY - avant.y);
    else if (doigts.size === 2 && ecart) {
      const d = distance();
      zoomer((zoom * d) / ecart);
      ecart = d;
    }
  }
  function relache(e: PointerEvent) {
    doigts.delete(e.pointerId);
    ecart = 0;
  }
  function molette(e: WheelEvent) {
    e.preventDefault();
    zoomer(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }
  function clavier(e: KeyboardEvent) {
    const pas = e.shiftKey ? 30 : 10;
    // Comme au doigt : la flèche déplace l'image dans son sens.
    const d: Record<string, [number, number]> = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] };
    if (d[e.key]) {
      e.preventDefault();
      placer(dx + d[e.key][0], dy + d[e.key][1]);
    } else if (e.key === '+' || e.key === '=') zoomer(zoom * 1.1);
    else if (e.key === '-') zoomer(zoom / 1.1);
  }

  function valider() {
    if (!demande || !image || !largeur) return;
    const cote = VUE / echelle;
    const toile = document.createElement('canvas');
    toile.width = toile.height = COTE;
    toile.getContext('2d')!.drawImage(image, largeur / 2 - dx / echelle - cote / 2, hauteur / 2 - dy / echelle - cote / 2, cote, cote, 0, 0, COTE, COTE);
    if (enregistrerPortrait(demande.nom, toile.toDataURL('image/jpeg', 0.85))) annulerRecadrage();
    else erreur = "Le portrait n'a pas pu être enregistré sur cet appareil.";
  }
</script>

<dialog class="recadrage" bind:this={fenetre} onclose={annulerRecadrage} aria-labelledby="recadrage-titre">
  {#if demande && !demande.url}
    <h2 id="recadrage-titre">Portrait de {demande.nom}</h2>
    <p class="meta">Choisissez une image, vous la cadrerez ensuite.</p>
    <ul class="galerie">
      {#each GALERIE as g (g.url)}
        <li><button type="button" onclick={() => prendreImage(g.url)}><img src={g.url} alt={g.description} loading="lazy" /></button></li>
      {/each}
    </ul>
    <label class="btn">
      Importer une image de cet appareil
      <input type="file" accept="image/*" hidden onchange={importer} />
    </label>
    <div class="row">
      {#if portraitDe(demande.nom)}<button class="btn d" type="button" onclick={retirer}>Retirer son portrait</button>{/if}
      <button class="btn" type="button" onclick={annulerRecadrage}>Annuler</button>
    </div>
  {:else if demande}
    <h2 id="recadrage-titre">Portrait de {demande.nom}</h2>
    <p class="meta">Faites glisser l'image pour la placer dans le médaillon. Zoomez avec le curseur, la molette, ou en pinçant.</p>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      class="vue"
      style="width: {VUE}px; height: {VUE}px"
      role="application"
      aria-label="Cadrage du portrait : les flèches déplacent l'image, plus et moins règlent le zoom"
      tabindex="0"
      onpointerdown={appui}
      onpointermove={glisse}
      onpointerup={relache}
      onpointercancel={relache}
      onwheel={molette}
      onkeydown={clavier}
    >
      <img
        bind:this={image}
        src={demande.url}
        alt=""
        draggable="false"
        onload={charge}
        onerror={() => (erreur = "Cette image n'a pas pu être lue.")}
        style="width: {largeur * echelle}px; height: {hauteur * echelle}px; transform: translate(calc(-50% + {dx}px), calc(-50% + {dy}px))"
      />
    </div>
    <label class="zoom">
      <span class="lab">Zoom</span>
      <input type="range" min="1" max={ZOOM_MAX} step="0.01" value={zoom} oninput={(e) => zoomer(Number(e.currentTarget.value))} />
    </label>
    {#if erreur}<p class="flash" role="alert">{erreur}</p>{/if}
    <div class="row">
      <button class="btn" type="button" onclick={() => prendreImage(null)}>Autre image</button>
      <button class="btn p" type="button" disabled={!largeur} onclick={valider}>Garder ce cadrage</button>
    </div>
  {/if}
</dialog>

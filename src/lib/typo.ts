/*
 * La typographie française veut une espace insécable avant « ; : ! ? » et à l'intérieur des guillemets : sans
 * elle, le signe peut se retrouver seul en début de ligne. Les textes du jeu sont écrits avec des espaces
 * ordinaires ; on les corrige à l'affichage.
 */
const INSECABLE = '\u00a0';
export const typographier = (texte: string): string => texte.replace(/ ([;:!?»])/g, `${INSECABLE}$1`).replace(/« /g, `«${INSECABLE}`);

/** Corrige tout le texte affiché sous `racine`, et ce qui s'y écrira ensuite. Les champs de saisie ne sont pas touchés. */
export function soignerLaTypographie(racine: HTMLElement): void {
  const corriger = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const avant = n.nodeValue ?? '';
      const apres = typographier(avant);
      if (apres !== avant) n.nodeValue = apres;
    } else if (n.nodeType === Node.ELEMENT_NODE && !['SCRIPT', 'STYLE', 'TEXTAREA'].includes((n as Element).tagName)) n.childNodes.forEach(corriger);
  };
  corriger(racine);
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'characterData') corriger(m.target);
      else m.addedNodes.forEach(corriger);
    }
  }).observe(racine, { childList: true, subtree: true, characterData: true });
}

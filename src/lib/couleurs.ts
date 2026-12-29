/*
 * Une couleur par type d'ennemi, d'après la lettre de ses pions (A, B, C…) : la même sur le plan, sur les
 * fiches et dans la légende. Six couleurs, puis on recommence ; la lettre reste toujours écrite sur le pion.
 */
export const couleurPion = (lettre: string): string => `var(--p${'ABCDEF'[(((lettre.toUpperCase().charCodeAt(0) - 65) % 6) + 6) % 6]})`;

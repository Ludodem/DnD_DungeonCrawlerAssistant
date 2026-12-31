/* Les donjons disponibles. Pour en ajouter un : un fichier de la même forme que saline.ts, inscrit ici. */
import type { DefMonstre, Theme } from '../moteur/types';
import { crypte } from './crypte';
import { fort } from './fort';
import { saline } from './saline';
import { temple } from './temple';
import { tour } from './tour';

export * from './commun';
export { ATTRIBUTION } from './srd';

export const THEMES: Record<string, Theme> = { saline, fort, tour, crypte, temple };
export const themeDe = (p: { reglages: { theme: string } }): Theme => THEMES[p.reglages.theme] ?? saline;

/** Tous les monstres de tous les donjons, sous le nom « thème.châssis ». */
export const DEFS: Record<string, DefMonstre> = Object.fromEntries(
  Object.values(THEMES).flatMap((t) => Object.entries({ ...t.defs, ...t.blocs }).map(([id, def]) => [`${t.id}.${id}`, def])),
);

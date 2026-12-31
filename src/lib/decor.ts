import crypte from '../assets/themes/crypte.jpg';
import fort from '../assets/themes/fort.jpg';
import saline from '../assets/themes/saline.jpg';
import temple from '../assets/themes/temple.jpg';
import tour from '../assets/themes/tour.jpg';

/*
 * L'habillage propre à chaque donjon : son image d'en-tête. Sa teinte est dans `lanterne.css`
 * (`[data-donjon='…']`). Un donjon sans image garde simplement l'en-tête sombre.
 */
const IMAGES: Record<string, string> = { saline, fort, tour, crypte, temple };
export const imageDuDonjon = (theme: string): string | undefined => IMAGES[theme];

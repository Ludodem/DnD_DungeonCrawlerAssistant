import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import '@fontsource/alegreya/latin-500.css';
import '@fontsource/alegreya/latin-500-italic.css';
import '@fontsource/alegreya/latin-700.css';
import '@fontsource/alegreya/latin-800.css';
import './styles/base.css';
import './styles/lanterne.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { soignerLaTypographie } from './lib/typo';

mount(App, { target: document.getElementById('app')! });
soignerLaTypographie(document.body);

/* Hors ligne : seulement sur le vrai site (pas dans un cadre d'aperçu, pas en développement). */
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.top === window) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

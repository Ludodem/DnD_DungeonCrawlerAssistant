import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import '@fontsource/bricolage-grotesque/latin-600.css';
import '@fontsource/bricolage-grotesque/latin-800.css';
import './styles/base.css';
import { mount } from 'svelte';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });

/* Hors ligne : seulement sur le vrai site (pas dans un cadre d'aperçu, pas en développement). */
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.top === window) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

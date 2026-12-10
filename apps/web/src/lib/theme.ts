export const THEME_STORAGE_KEY = 'meurole-tema';
export type Theme = 'dark' | 'light';

// Roda no <head> antes da pintura: o escuro é o padrão, o claro só se a pessoa escolheu.
export const themeBootScript = `try{document.documentElement.dataset.theme=localStorage.getItem('${THEME_STORAGE_KEY}')==='light'?'light':'dark'}catch(e){}`;

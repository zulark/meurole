// Na web, o próprio localStorage do navegador.
export const sessionStorageAdapter =
  typeof window === 'undefined' ? undefined : window.localStorage;

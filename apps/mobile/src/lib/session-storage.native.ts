import 'expo-sqlite/localStorage/install';

// No celular, o localStorage vem do expo-sqlite (persistente entre aberturas do app).
export const sessionStorageAdapter = globalThis.localStorage;

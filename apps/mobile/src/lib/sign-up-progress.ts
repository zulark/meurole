import { useSyncExternalStore } from 'react';

// Entre o signUp (a sessão já existe) e a gravação do aceite, a verificação de termos
// não deve mandar a pessoa para a tela de aceite que ela acabou de preencher.
let signUpInProgress = false;
const listeners = new Set<() => void>();

export function setSignUpInProgress(value: boolean) {
  signUpInProgress = value;
  for (const listener of listeners) listener();
}

export function useSignUpInProgress() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => signUpInProgress,
  );
}

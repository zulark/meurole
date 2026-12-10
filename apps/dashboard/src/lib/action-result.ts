export interface ActionResult {
  ok: boolean;
  message: string | null;
  // Valores digitados, devolvidos para o formulário não apagar tudo em caso de erro (nunca a senha).
  values?: Record<string, string>;
}

export const idleResult: ActionResult = { ok: false, message: null };

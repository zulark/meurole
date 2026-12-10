export interface ActionResult {
  ok: boolean;
  message: string | null;
  // Código de erro da API, para a tela reagir a casos específicos (ex.: perfil incompleto).
  code?: string;
  // Valores digitados, devolvidos para o formulário não apagar tudo em caso de erro (nunca a senha).
  values?: Record<string, string>;
}

export const idleResult: ActionResult = { ok: false, message: null };

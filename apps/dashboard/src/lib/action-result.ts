export interface ActionResult {
  ok: boolean;
  message: string | null;
}

export const idleResult: ActionResult = { ok: false, message: null };

import 'server-only';
import { ApiRequestError } from '@meurole/api-client';
import { getWebEnv } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// Envia um arquivo como corpo cru (o client tipado só manda JSON).
export async function putBinary(path: string, file: File): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  const response = await fetch(`${getWebEnv().apiUrl}${path}`, {
    method: 'PUT',
    headers: { 'content-type': file.type, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: Buffer.from(await file.arrayBuffer()),
  });
  if (response.ok) return;
  const body = (await response.json().catch(() => null)) as {
    code?: string;
    message?: string;
  } | null;
  throw new ApiRequestError(
    response.status,
    body?.code ?? 'upload_failed',
    response.status === 413
      ? 'A imagem passa de 5 MB.'
      : (body?.message ?? 'Não foi possível enviar a imagem.'),
  );
}

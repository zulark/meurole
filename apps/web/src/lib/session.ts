import 'server-only';
import { io } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface SessionUser {
  id: string;
  email: string | null;
}

// Quem está logado, conferido pela assinatura do JWT (sem ida ao Supabase a cada página).
export async function getSessionUser(): Promise<SessionUser | null> {
  await io();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
}

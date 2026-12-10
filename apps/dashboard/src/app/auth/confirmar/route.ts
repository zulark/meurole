import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// Destino do link de confirmação de e-mail do Supabase (fluxo PKCE): troca o código pela sessão
// e já leva a pessoa para dentro do painel. Só entra em uso com a confirmação de e-mail ligada
// (ver entrar/actions.ts). O PKCE exige abrir o link no mesmo navegador em que a conta foi criada.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/', request.url));
  }
  return NextResponse.redirect(new URL('/entrar?erro=confirmacao', request.url));
}

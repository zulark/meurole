import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/safe-next-path';

// O site é público; estas áreas pedem login. A autorização de verdade é da API (papel + RLS).
const PRIVATE_PATHS = [
  '/painel',
  '/empresas',
  '/o/',
  '/conta',
  '/favoritos',
  '/ingressos',
  '/pedido/',
  '/aceite',
];

const PANEL_PATHS = ['/painel', '/empresas', '/o/'];

function isPrivate(pathname: string) {
  return (
    PRIVATE_PATHS.some(
      (path) =>
        pathname === path.replace(/\/$/, '') ||
        pathname.startsWith(path.endsWith('/') ? path : `${path}/`),
    ) && !pathname.startsWith('/conta-excluida')
  );
}

// Renova o token do Supabase a cada navegação e manda quem não entrou para /entrar.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    (process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL)!,
    (process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_KEY)!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet)
            response.cookies.set(name, value, options);
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;

  // Área da empresa cai no login do painel; o resto, no login do site.
  if (!data?.claims && isPrivate(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = PANEL_PATHS.some((path) => pathname.startsWith(path))
      ? '/entrar/empresa'
      : '/entrar';
    loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(loginUrl);
  }

  // Quem já entrou não precisa ver a tela de login de novo.
  if (data?.claims && (pathname === '/entrar' || pathname === '/entrar/empresa')) {
    const destination =
      pathname === '/entrar/empresa'
        ? '/painel'
        : safeNextPath(request.nextUrl.searchParams.get('next'));
    return NextResponse.redirect(new URL(destination, request.url));
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|webp)$).*)'],
};

import Link from 'next/link';
import { buttonClasses } from '@/components/button-classes';
import { getSessionUser } from '@/lib/session';

// A assinatura ainda não existe: quem não tem conta é convidado a criar uma; quem tem, só é informado.
export async function MembershipCall() {
  const user = await getSessionUser();
  if (user) {
    return (
      <p className="max-w-xl text-sm text-nevoa">
        Você já está conectado. Quando as assinaturas abrirem, o botão de assinar aparece aqui e na
        sua conta, sem nenhum cadastro extra.
      </p>
    );
  }
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
      <Link
        href={`/entrar?next=${encodeURIComponent('/clube')}`}
        className={`${buttonClasses('primary')} min-h-11 px-5`}
      >
        Entrar ou criar conta
      </Link>
      <p className="max-w-md text-sm text-nevoa">
        Com a conta pronta e o CPF no perfil, assinar vai levar um minuto quando abrir.
      </p>
    </div>
  );
}

export function MembershipCallFallback() {
  return <div className="h-11 w-full max-w-md animate-pulse rounded-xl bg-areia" />;
}

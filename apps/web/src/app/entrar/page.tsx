import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { safeNextPath } from '@/lib/safe-next-path';
import { AuthForm } from './auth-form';
import { AuthShell } from './auth-shell';

export const metadata: Metadata = { title: 'Entrar' };

export default function SignInPage({ searchParams }: PageProps<'/entrar'>) {
  return (
    <AuthShell
      credentialTitle="Sua conta"
      credentialFooter={['ACESSO · LIBERADO', 'MEUROLÊ']}
      pitch="Compre ingressos, guarde seus favoritos e tenha a credencial de entrada sempre no celular."
      heading="Entrar"
      subtitle={
        <>
          Entre ou crie sua conta para continuar. Produz eventos?{' '}
          <Link href="/entrar/empresa" className="font-semibold text-grafite underline">
            Acesse o painel da empresa
          </Link>
          .
        </>
      }
    >
      <Suspense fallback={<AuthForm nextPath="/" />}>
        <AuthFormWithNext searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function AuthFormWithNext({ searchParams }: Pick<PageProps<'/entrar'>, 'searchParams'>) {
  const { next } = await searchParams;
  return <AuthForm nextPath={safeNextPath(next)} />;
}

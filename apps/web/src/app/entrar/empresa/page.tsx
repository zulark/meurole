import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { safeNextPath } from '@/lib/safe-next-path';
import { AuthForm } from '../auth-form';
import { AuthShell } from '../auth-shell';

export const metadata: Metadata = { title: 'Painel da empresa' };

const PANEL_PATHS = ['/painel', '/empresas', '/o/'];

export default function CompanySignInPage({ searchParams }: PageProps<'/entrar/empresa'>) {
  return (
    <AuthShell
      credentialTitle="Produção"
      credentialFooter={['ACESSO · PAINEL', 'EMPRESA']}
      pitch="Crie eventos, abra lotes, acompanhe as vendas em tempo real, resolva reembolsos e libere a entrada pela câmera."
      heading="Painel da empresa"
      subtitle={
        <>
          Entre com a conta da sua produtora. Veio comprar ingresso?{' '}
          <Link href="/entrar" className="font-semibold text-grafite underline">
            Entre pelo site
          </Link>
          .
        </>
      }
    >
      <Suspense fallback={<AuthForm nextPath="/painel" submitLabel="Entrar no painel" />}>
        <CompanyAuthForm searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

// Depois do login vai para o painel, ou para a página do painel que a pessoa tentou abrir.
async function CompanyAuthForm({
  searchParams,
}: Pick<PageProps<'/entrar/empresa'>, 'searchParams'>) {
  const { next } = await searchParams;
  const requested = safeNextPath(next, '/painel');
  const nextPath = PANEL_PATHS.some((path) => requested.startsWith(path)) ? requested : '/painel';
  return <AuthForm nextPath={nextPath} submitLabel="Entrar no painel" />;
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { signOut } from '@/app/entrar/actions';
import { TermsGate } from '@/components/terms-gate';
import { Wordmark } from '@/components/wordmark';
import { CreateOrganizationForm } from './create-organization-form';

export const metadata: Metadata = { title: 'Nova empresa' };

export default function NewOrganizationPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8 sm:p-8">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-cracha border border-linha bg-cracha p-5 sm:gap-8 sm:p-8">
        <Wordmark />
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-extrabold tracking-apertado">
            Cadastre sua empresa
          </h1>
          <p className="text-nevoa">
            Eventos, vendas e equipe ficam separados por empresa. Você entra como proprietário.
          </p>
        </div>
        <CreateOrganizationForm />
        <div className="flex gap-6 border-t border-linha pt-2 text-sm font-semibold text-nevoa">
          <Link href="/conta" className="py-2 hover:text-grafite">
            Minha conta
          </Link>
          <form action={signOut}>
            <button type="submit" className="py-2 hover:text-grafite">
              Sair
            </button>
          </form>
        </div>
      </div>
      <Suspense>
        <TermsGate />
      </Suspense>
    </main>
  );
}

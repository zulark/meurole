import type { Metadata } from 'next';
import { Wordmark } from '@/components/wordmark';
import { CreateOrganizationForm } from './create-organization-form';

export const metadata: Metadata = { title: 'Nova empresa' };

export default function NewOrganizationPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="flex w-full max-w-md flex-col gap-8 rounded-cracha border border-linha bg-cracha p-8">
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
      </div>
    </main>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import { requirePanelArea } from '@/lib/organization-access';
import { NewEventForm } from './new-event-form';

export const metadata: Metadata = { title: 'Novo evento' };

export default function NewEventPage({ params }: PageProps<'/o/[organizationId]/eventos/novo'>) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado sm:text-titulo">
          Novo evento
        </h1>
        <p className="text-nevoa">
          O evento é salvo como rascunho. Você revisa e publica na próxima tela.
        </p>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <FormWithOrganization params={params} />
      </Suspense>
    </div>
  );
}

async function FormWithOrganization({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  await requirePanelArea(organizationId, 'gestao');
  return (
    <>
      <NewEventForm organizationId={organizationId} />
      <Link
        href={`/o/${organizationId}/eventos`}
        className="-my-2 self-start py-2 text-sm font-semibold text-nevoa hover:text-grafite"
      >
        Voltar para eventos
      </Link>
    </>
  );
}

import type { Metadata } from 'next';
import { Suspense } from 'react';
import { requirePanelArea } from '@/lib/organization-access';
import { Scanner } from './scanner';

export const metadata: Metadata = { title: 'Portaria' };

export default function CheckInPage({ params }: PageProps<'/o/[organizationId]/portaria'>) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado sm:text-titulo">
          Portaria
        </h1>
        <p className="max-w-xl text-nevoa">
          Leia o QR do ingresso com a câmera. Cada ingresso entra uma vez só; o QR muda a cada 30
          segundos, então print ou foto não passam.
        </p>
      </header>
      <Suspense>
        <ScannerFromParams params={params} />
      </Suspense>
    </div>
  );
}

async function ScannerFromParams({
  params,
}: Pick<PageProps<'/o/[organizationId]/portaria'>, 'params'>) {
  const { organizationId } = await params;
  await requirePanelArea(organizationId, 'portaria');
  return <Scanner organizationId={organizationId} />;
}

'use client';

import Link from 'next/link';
import { buttonClasses } from '@/components/button-classes';
import { Wordmark } from '@/components/wordmark';

// Falha ao montar a página (ex.: API fora do ar). Fica no lugar do layout inteiro, então traz a marca.
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4 py-16 text-center">
      <Link href="/" aria-label="Início">
        <Wordmark />
      </Link>
      <div className="flex max-w-md flex-col gap-3">
        <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado">
          Não foi possível carregar esta página.
        </h1>
        <p className="text-nevoa">
          O serviço não respondeu. Tente de novo em instantes; seus ingressos e pedidos continuam
          guardados.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className={buttonClasses('primary')}>
          Tentar de novo
        </button>
        <Link href="/" className={buttonClasses('quiet')}>
          Ir para o início
        </Link>
      </div>
    </main>
  );
}

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Wordmark } from '@/components/wordmark';

export function AuthShell({
  credentialTitle,
  credentialFooter,
  pitch,
  heading,
  subtitle,
  children,
}: {
  credentialTitle: string;
  credentialFooter: [string, string];
  pitch: string;
  heading: string;
  subtitle: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-cortina p-12 text-papel lg:flex lg:flex-col lg:justify-between">
        <Link href="/">
          <Wordmark />
        </Link>
        <div className="flex justify-center">
          <div className="flex w-72 flex-col items-center">
            <div className="h-28 w-7 bg-holofote" aria-hidden="true" />
            <div className="-mt-2 flex w-full animate-desce-cordao flex-col overflow-hidden rounded-cracha bg-cracha text-grafite shadow-cordao">
              <div className="flex justify-center pt-4">
                <span
                  className="h-3 w-14 rounded-full border-2 border-grafite bg-areia"
                  aria-hidden="true"
                />
              </div>
              <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-6">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-nevoa uppercase">Credencial</span>
                  <span className="font-display text-2xl leading-none font-extrabold tracking-apertado">
                    {credentialTitle}
                  </span>
                </div>
                <span className="font-display text-2xl font-extrabold tracking-apertado">
                  24<span className="text-holofote">/</span>7
                </span>
              </div>
              <div className="flex items-center justify-between bg-holofote px-5 py-3 font-mono text-xs font-semibold text-tinta">
                <span>{credentialFooter[0]}</span>
                <span>{credentialFooter[1]}</span>
              </div>
            </div>
          </div>
        </div>
        <p className="max-w-md text-lg text-papel/75">{pitch}</p>
      </section>

      <section className="flex flex-col items-center justify-center gap-8 px-4 pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:gap-10 sm:p-8">
        <div className="flex w-full max-w-md flex-col gap-2">
          <Link href="/" className="-mx-1 flex h-11 items-center self-start px-1 lg:hidden">
            <Wordmark />
          </Link>
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado break-words sm:text-titulo">
            {heading}
          </h1>
          <div className="text-nevoa">{subtitle}</div>
        </div>
        {children}
      </section>
    </main>
  );
}

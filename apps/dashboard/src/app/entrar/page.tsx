import type { Metadata } from 'next';
import { Wordmark } from '@/components/wordmark';
import { AuthForm } from './auth-form';

export const metadata: Metadata = { title: 'Entrar' };

export default function SignInPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-cortina p-12 text-camarim lg:flex lg:flex-col lg:justify-between">
        <Wordmark />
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
                    Produção
                  </span>
                </div>
                <span className="font-display text-2xl font-extrabold tracking-apertado">
                  24<span className="text-holofote">/</span>7
                </span>
              </div>
              <div className="flex items-center justify-between bg-holofote px-5 py-3 font-mono text-xs font-semibold">
                <span>ACESSO · PAINEL</span>
                <span>EMPRESA</span>
              </div>
            </div>
          </div>
        </div>
        <p className="max-w-md text-lg text-areia">
          Crie eventos, abra lotes, acompanhe as vendas em tempo real e resolva reembolsos sem
          planilha.
        </p>
      </section>

      <section className="flex flex-col items-center justify-center gap-10 p-8">
        <div className="flex w-full max-w-md flex-col gap-2">
          <span className="lg:hidden">
            <Wordmark />
          </span>
          <h1 className="font-display text-titulo font-extrabold tracking-apertado">
            Painel da empresa
          </h1>
          <p className="text-nevoa">Entre com a conta da sua produtora.</p>
        </div>
        <AuthForm />
      </section>
    </main>
  );
}

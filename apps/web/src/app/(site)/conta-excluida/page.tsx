import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClasses } from '@/components/button-classes';
import { Wordmark } from '@/components/wordmark';

export const metadata: Metadata = { title: 'Conta excluída' };

export default function DeletedAccountPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-cracha border border-linha bg-cracha p-8">
        <Wordmark />
        <h1 className="font-display text-3xl font-extrabold tracking-apertado">Conta excluída</h1>
        <p className="text-grafite-suave">
          Apagamos seus dados pessoais. Pedidos e pagamentos continuam guardados, sem identificar
          você, pelo prazo que a lei fiscal e o Código de Defesa do Consumidor exigem.
        </p>
        <Link href="/entrar" className={buttonClasses('quiet')}>
          Voltar para o início
        </Link>
      </div>
    </main>
  );
}

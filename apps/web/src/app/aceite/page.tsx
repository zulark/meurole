import { formatLegalVersion, privacyPolicy, termsOfUse } from '@meurole/brand';
import type { Metadata } from 'next';
import { signOut } from '@/app/entrar/actions';
import { Wordmark } from '@/components/wordmark';
import { AcceptanceForm } from './acceptance-form';

export const metadata: Metadata = { title: 'Termos e privacidade' };

export default function AcceptancePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="flex w-full max-w-lg flex-col gap-8 rounded-cracha border border-linha bg-cracha p-8">
        <Wordmark />
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-extrabold tracking-apertado">
            Termos e privacidade
          </h1>
          <p className="text-nevoa">
            Antes de continuar, leia e aceite a versão vigente dos Termos de Uso (
            {formatLegalVersion(termsOfUse.version)}) e da Política de Privacidade (
            {formatLegalVersion(privacyPolicy.version)}). Eles explicam as regras da plataforma e
            como tratamos seus dados pessoais.
          </p>
        </div>
        <AcceptanceForm />
        <form action={signOut}>
          <button type="submit" className="text-sm font-semibold text-nevoa hover:text-grafite">
            Sair sem aceitar
          </button>
        </form>
      </div>
    </main>
  );
}

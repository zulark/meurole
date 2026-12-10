import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { getMyMembership } from '@/lib/membership';
import { billingIntervalLabels, formatLongDate } from '@/lib/membership-labels';

export const metadata: Metadata = { title: 'Assinatura do Clube Rolezeiro' };

// Retorno do Checkout do Stripe. A confirmação chega por webhook e pode levar alguns segundos.
export default function ClubThanksPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <span className="font-mono text-xs font-semibold text-holofote-escuro uppercase">
        Clube Rolezeiro
      </span>
      <Suspense fallback={<div className="h-32 animate-pulse rounded-cracha bg-areia" />}>
        <MembershipConfirmation />
      </Suspense>
      <div className="flex flex-wrap gap-2">
        <Link href="/eventos" className={buttonClasses('primary')}>
          Ver eventos
        </Link>
        <Link href="/conta" className={buttonClasses('quiet')}>
          Minha conta
        </Link>
      </div>
    </main>
  );
}

async function MembershipConfirmation() {
  const membership = await getMyMembership();
  if (membership?.current) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-titulo leading-none font-extrabold tracking-apertado">
          Você é membro
        </h1>
        <p className="text-lg text-grafite-suave">
          Plano {membership.plan.name} ({billingIntervalLabels[membership.plan.billingInterval]}).
          {membership.currentPeriodEnd
            ? ` A próxima cobrança é em ${formatLongDate(membership.currentPeriodEnd)}.`
            : ''}{' '}
          O desconto na taxa já vale no próximo pedido, e as pré-vendas Rolezeiro aparecem na página
          de cada evento participante.
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <h1 className="font-display text-titulo leading-none font-extrabold tracking-apertado">
        Assinatura recebida
      </h1>
      <p className="text-lg text-grafite-suave">
        Estamos confirmando o pagamento com o cartão. Costuma levar poucos segundos; assim que for
        aprovado, a assinatura aparece na sua conta e as vantagens passam a valer.
      </p>
    </div>
  );
}

'use client';

import { formatCents, formatPercentFromBasisPoints } from '@meurole/brand';
import type {
  MembershipBillingInterval,
  MembershipPlanCode,
  MembershipPlanDto,
} from '@meurole/contracts';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { subscribeToClub } from './actions';
import { ClubIcon } from './benefit-icons';

// visitor: sem login; customer: logado sem assinatura em andamento; member: assinatura em andamento.
export type ClubViewer = 'visitor' | 'customer' | 'member';

interface PlanFeature {
  text: string;
  soon?: boolean;
}

const tierCopy: Record<
  MembershipPlanCode,
  { summary: string; featured: boolean; features: (plan: MembershipPlanDto) => PlanFeature[] }
> = {
  rolezeiro: {
    summary: 'Para quem vai a um ou dois eventos por mês.',
    featured: false,
    features: (plan) => [
      { text: `Pré-venda Rolezeiro: até ${plan.membersWindowTicketLimit} ingressos por evento` },
      { text: discountText(plan) },
      { text: 'Taxa devolvida em reembolsos' },
      { text: 'Prioridade na fila virtual', soon: true },
      { text: 'Taxa zero em um pedido no mês do aniversário', soon: true },
    ],
  },
  rolezeiro_mais: {
    summary: 'Para quem compra para o grupo e vai com frequência.',
    featured: true,
    features: (plan) => [
      { text: 'Tudo do Rolezeiro' },
      { text: `Pré-venda Rolezeiro: até ${plan.membersWindowTicketLimit} ingressos por evento` },
      { text: discountText(plan) },
      { text: 'Prazo de reembolso maior nos eventos que oferecem', soon: true },
    ],
  },
};

function discountText(plan: MembershipPlanDto) {
  const limit = `em até ${plan.feeDiscountMonthlyTickets} ingressos por mês`;
  const main =
    plan.feeDiscountBasisPoints >= 10_000
      ? `Taxa de serviço zerada ${limit}`
      : `${formatPercentFromBasisPoints(plan.feeDiscountBasisPoints)} de desconto na taxa de serviço, ${limit}`;
  return plan.feeDiscountOverflowBasisPoints > 0
    ? `${main}, e ${formatPercentFromBasisPoints(plan.feeDiscountOverflowBasisPoints)} de desconto depois disso`
    : main;
}

const tierOrder: MembershipPlanCode[] = ['rolezeiro', 'rolezeiro_mais'];

export function PlanPicker({
  plans,
  viewer,
  currentPlanId,
}: {
  plans: MembershipPlanDto[];
  viewer: ClubViewer;
  currentPlanId: string | null;
}) {
  const [billingInterval, setBillingInterval] = useState<MembershipBillingInterval>(
    () => plans.find((plan) => plan.id === currentPlanId)?.billingInterval ?? 'month',
  );
  const [state, action] = useActionState(subscribeToClub, idleResult);
  const visiblePlans = tierOrder
    .map((code) =>
      plans.find((plan) => plan.code === code && plan.billingInterval === billingInterval),
    )
    .filter((plan): plan is MembershipPlanDto => plan !== undefined);

  return (
    <div className="flex flex-col gap-5">
      <div
        className="inline-flex self-start rounded-xl bg-areia p-1"
        role="radiogroup"
        aria-label="Período de cobrança"
      >
        {(['month', 'year'] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={billingInterval === option}
            onClick={() => setBillingInterval(option)}
            className={`min-h-10 rounded-lg px-4 text-sm font-bold transition-colors ${
              billingInterval === option
                ? 'bg-grafite text-camarim'
                : 'text-grafite-suave hover:bg-linha'
            }`}
          >
            {option === 'month' ? 'Mensal' : 'Anual'}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visiblePlans.map((plan) => {
          const copy = tierCopy[plan.code];
          const mutedText = copy.featured ? 'text-papel/75' : 'text-nevoa';
          return (
            <article
              key={plan.id}
              className={`relative flex flex-col gap-6 overflow-hidden rounded-cracha p-6 sm:p-8 ${
                copy.featured
                  ? 'bg-cortina text-papel shadow-cordao'
                  : 'border border-linha bg-cracha'
              }`}
            >
              {copy.featured ? (
                <div
                  className="pointer-events-none absolute -top-20 -right-20 size-64 opacity-35 [background-image:radial-gradient(circle,rgb(255_90_31/0.6)_1.2px,transparent_1.8px)] [background-size:10px_10px] [mask-image:radial-gradient(circle,#000,transparent_70%)]"
                  aria-hidden="true"
                />
              ) : null}
              <div className="relative flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-2xl font-extrabold tracking-apertado sm:text-3xl">
                    {plan.name}
                  </h3>
                  {copy.featured ? (
                    <span className="rounded-full bg-holofote px-2.5 py-1 text-xs font-bold text-tinta">
                      Mais vantagens
                    </span>
                  ) : null}
                </div>
                <p className={mutedText}>{copy.summary}</p>
              </div>
              <div className="relative flex flex-col gap-1">
                <p className="flex items-baseline gap-1.5">
                  <span className="font-display text-5xl font-extrabold tracking-apertado">
                    {formatCents(plan.priceCents)}
                  </span>
                  <span className={mutedText}>
                    {billingInterval === 'year' ? 'por ano' : 'por mês'}
                  </span>
                </p>
                <p className={`text-sm ${mutedText}`}>
                  {billingInterval === 'year'
                    ? `Equivale a ${formatCents(Math.round(plan.priceCents / 12))} por mês. Cobrado de uma vez, renova a cada ano.`
                    : 'Renova todo mês. Cancele quando quiser.'}
                </p>
              </div>
              <ul className="relative flex flex-col gap-3">
                {copy.features(plan).map((feature) => (
                  <li key={feature.text} className="flex gap-3">
                    <ClubIcon
                      name="check"
                      className={`mt-0.5 size-5 shrink-0 ${copy.featured ? 'text-holofote' : 'text-holofote-escuro'}`}
                    />
                    <span>
                      {feature.text}
                      {feature.soon ? (
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 align-middle text-[0.7rem] font-semibold ${
                            copy.featured ? 'bg-papel/15 text-papel/80' : 'bg-areia text-nevoa'
                          }`}
                        >
                          em breve
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="relative mt-auto">
                <PlanAction
                  plan={plan}
                  viewer={viewer}
                  isCurrent={plan.id === currentPlanId}
                  featured={copy.featured}
                  action={action}
                />
              </div>
            </article>
          );
        })}
      </div>

      {state.message ? (
        <div className="flex flex-col gap-2">
          <FormMessage message={state.message} />
          <FailureLink code={state.code} />
        </div>
      ) : null}
    </div>
  );
}

function PlanAction({
  plan,
  viewer,
  isCurrent,
  featured,
  action,
}: {
  plan: MembershipPlanDto;
  viewer: ClubViewer;
  isCurrent: boolean;
  featured: boolean;
  action: (formData: FormData) => void;
}) {
  if (viewer === 'visitor') {
    return (
      <Link
        href={`/entrar?next=${encodeURIComponent('/clube')}`}
        className={`${buttonClasses(featured ? 'primary' : 'secondary')} min-h-11 w-full`}
      >
        Entrar para assinar
      </Link>
    );
  }
  if (viewer === 'member') {
    return (
      <div
        className={`flex min-h-11 items-center justify-center rounded-xl border-2 border-dashed px-4 py-2.5 text-center text-sm font-bold ${
          featured ? 'border-papel/30 text-papel/80' : 'border-linha text-nevoa'
        }`}
      >
        {isCurrent ? 'Seu plano atual' : 'Para trocar de plano, use Gerenciar assinatura na conta'}
      </div>
    );
  }
  return (
    <form action={action} className="flex [&>button]:min-h-11 [&>button]:w-full">
      <input type="hidden" name="planId" value={plan.id} />
      <SubmitButton
        variant={featured ? 'primary' : 'secondary'}
        pendingLabel="Abrindo o pagamento…"
      >
        Assinar {plan.name}
      </SubmitButton>
    </form>
  );
}

function FailureLink({ code }: { code: string | undefined }) {
  const linkClasses = 'text-sm font-bold underline underline-offset-2';
  if (code === 'profile_incomplete')
    return (
      <Link href="/conta?pendente=clube" className={linkClasses}>
        Completar meu cadastro
      </Link>
    );
  if (code === 'legal_acceptance_required')
    return (
      <Link href="/aceite" className={linkClasses}>
        Ver os termos
      </Link>
    );
  if (code === 'membership_already_active')
    return (
      <Link href="/conta" className={linkClasses}>
        Ver minha assinatura
      </Link>
    );
  return null;
}

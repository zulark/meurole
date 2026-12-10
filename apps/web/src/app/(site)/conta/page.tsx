import {
  consentPurposeLabels,
  consentSourceLabels,
  formatCents,
  formatDateTime,
  formatLegalVersion,
  formatPercentFromBasisPoints,
  legalContact,
  maskPhoneInput,
} from '@meurole/brand';
import type { MyMembershipDto } from '@meurole/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { signOut } from '@/app/entrar/actions';
import { buttonClasses } from '@/components/button-classes';
import { SubmitButton } from '@/components/form-controls';
import { PageSkeleton } from '@/components/page-skeleton';
import { StatusBadge } from '@/components/status-badge';
import { getApi, request } from '@/lib/api';
import { getMyMembership } from '@/lib/membership';
import {
  billingIntervalLabels,
  formatLongDate,
  membershipStatusLabel,
} from '@/lib/membership-labels';
import { getMyOrganizations } from '@/lib/organization-access';
import { setMarketingConsent } from './actions';
import { DeleteAccountForm } from './delete-account-form';
import { MembershipPortalForm, MembershipWithdrawalForm } from './membership-forms';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'Minha conta' };

export default function AccountPage({ searchParams }: PageProps<'/conta'>) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-titulo leading-none font-extrabold tracking-apertado">
          Minha conta
        </h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/ingressos" className={buttonClasses('quiet')}>
            Meus ingressos
          </Link>
          <Suspense>
            <PanelLink />
          </Suspense>
        </div>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <AccountContent searchParams={searchParams} />
      </Suspense>
      <form action={signOut}>
        <button
          type="submit"
          className="-my-2 py-2 text-sm font-semibold text-nevoa hover:text-grafite"
        >
          Sair
        </button>
      </form>
    </main>
  );
}

function nationalPhone(phone: string | null | undefined) {
  return phone ? maskPhoneInput(phone.replace(/^\+55/, '')) : '';
}

async function PanelLink() {
  const organizations = await getMyOrganizations();
  if (organizations.length === 0) return null;
  return (
    <Link href="/painel" className={buttonClasses('quiet')}>
      Painel da empresa
    </Link>
  );
}

async function AccountContent({ searchParams }: Pick<PageProps<'/conta'>, 'searchParams'>) {
  const { pendente } = await searchParams;
  const api = await getApi();
  const [me, consents, membership] = await Promise.all([
    request(api.GET('/v1/me')),
    request(api.GET('/v1/me/consents')),
    getMyMembership(),
  ]);

  return (
    <>
      {pendente === 'compra' ? (
        <p role="alert" className="rounded-xl bg-holofote-claro px-4 py-3 text-sm">
          Para comprar ingressos, preencha nome, CPF e celular e salve. Depois é só voltar ao
          evento.
        </p>
      ) : null}
      {pendente === 'clube' ? (
        <p role="alert" className="rounded-xl bg-holofote-claro px-4 py-3 text-sm">
          Para assinar o Clube Rolezeiro, preencha nome e CPF e salve. Depois é só voltar à página
          do clube.
        </p>
      ) : null}
      {pendente === 'perfil' ? (
        <p role="alert" className="rounded-xl bg-alerta-claro px-4 py-3 text-sm text-alerta">
          Sua conta foi criada, mas não conseguimos salvar seus dados pessoais. Isso costuma
          acontecer quando o CPF já está vinculado a outra conta. Confira e salve de novo.
        </p>
      ) : null}

      <section className="flex flex-col gap-5 rounded-cracha border border-linha bg-cracha p-5 sm:p-6">
        <h2 className="font-display text-xl font-extrabold tracking-apertado">Dados pessoais</h2>
        <ProfileForm
          email={me.email}
          fullName={me.profile?.fullName ?? ''}
          phone={nationalPhone(me.profile?.phone)}
          cpfMasked={me.profile?.cpfMasked ?? null}
        />
      </section>

      <MembershipSection membership={membership} />

      <section className="flex min-w-0 flex-col gap-5 rounded-cracha border border-linha bg-cracha p-5 sm:p-6">
        <h2 className="font-display text-xl font-extrabold tracking-apertado">Privacidade</h2>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-camarim p-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Novidades e ofertas por e-mail</span>
            <span className="text-sm text-nevoa">
              {me.legal.marketing
                ? 'Você autorizou o envio.'
                : 'Você não recebe esse tipo de e-mail.'}
            </span>
          </div>
          <form action={setMarketingConsent}>
            <input type="hidden" name="granted" value={me.legal.marketing ? 'false' : 'true'} />
            <SubmitButton
              pendingLabel="Salvando…"
              variant={me.legal.marketing ? 'quiet' : 'secondary'}
            >
              {me.legal.marketing ? 'Parar de receber' : 'Quero receber'}
            </SubmitButton>
          </form>
        </div>

        <ul className="flex flex-col gap-2 text-sm">
          <li>
            <Link
              href="/termos"
              target="_blank"
              className="font-semibold underline underline-offset-2"
            >
              Termos de Uso
            </Link>{' '}
            <span className="text-nevoa">
              {me.legal.termsOfUseVersion
                ? `aceitos na versão de ${formatLegalVersion(me.legal.termsOfUseVersion)}`
                : 'ainda não aceitos'}
            </span>
          </li>
          <li>
            <Link
              href="/privacidade"
              target="_blank"
              className="font-semibold underline underline-offset-2"
            >
              Política de Privacidade
            </Link>{' '}
            <span className="text-nevoa">
              {me.legal.privacyPolicyVersion
                ? `aceita na versão de ${formatLegalVersion(me.legal.privacyPolicyVersion)}`
                : 'ainda não aceita'}
            </span>
          </li>
        </ul>

        <p className="text-sm text-grafite-suave">
          Pela LGPD, você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados,
          além de saber com quem os compartilhamos. Escreva para{' '}
          <a
            href={`mailto:${legalContact.privacyEmail}`}
            className="font-semibold break-all underline"
          >
            {legalContact.privacyEmail}
          </a>
          . Respondemos em até 15 dias.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-camarim p-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Baixar meus dados</span>
            <span className="text-sm text-nevoa">
              Conta, consentimentos, pedidos, ingressos e reembolsos num arquivo JSON.
            </span>
          </div>
          <a href="/conta/exportar" className={buttonClasses('secondary')}>
            Baixar arquivo
          </a>
        </div>

        {consents.length > 0 ? (
          <details className="text-sm">
            <summary className="cursor-pointer py-2 font-semibold">Histórico de aceites</summary>
            {/* No celular a tabela rola de lado em vez de espremer as colunas. */}
            <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
              <table className="mt-1 w-full min-w-[32rem] text-left">
                <thead className="text-xs text-nevoa uppercase">
                  <tr>
                    <th className="py-2 font-semibold">Quando</th>
                    <th className="py-2 font-semibold">O quê</th>
                    <th className="py-2 font-semibold">Decisão</th>
                    <th className="py-2 font-semibold">Onde</th>
                  </tr>
                </thead>
                <tbody>
                  {consents.map((consent) => (
                    <tr
                      key={`${consent.createdAt}-${consent.purpose}`}
                      className="border-t border-linha"
                    >
                      <td className="py-2 font-mono text-xs">
                        {formatDateTime(consent.createdAt)}
                      </td>
                      <td className="py-2">
                        {consentPurposeLabels[consent.purpose]} (
                        {formatLegalVersion(consent.version)})
                      </td>
                      <td className="py-2">{consent.granted ? 'Aceito' : 'Recusado'}</td>
                      <td className="py-2">{consentSourceLabels[consent.source]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ) : null}
      </section>

      <section className="flex flex-col gap-4 rounded-cracha border border-alerta-claro bg-cracha p-5 sm:p-6">
        <h2 className="font-display text-xl font-extrabold tracking-apertado">Excluir conta</h2>
        <p className="text-sm text-grafite-suave">
          Apagamos nome, CPF, celular e e-mail, e você sai das empresas em que participa. Pedidos e
          pagamentos ficam guardados sem identificar você, pelo prazo que a lei exige. Não dá para
          desfazer. Antes, resolva o que ainda depende da conta: ingressos para eventos futuros,
          pedidos aguardando pagamento, reembolsos em andamento e empresas em que você é o único
          proprietário.
        </p>
        <details>
          <summary className="cursor-pointer py-2 text-sm font-semibold text-alerta">
            Quero excluir minha conta
          </summary>
          <div className="pt-2">
            <DeleteAccountForm email={me.email} />
          </div>
        </details>
      </section>
    </>
  );
}

function MembershipSection({ membership }: { membership: MyMembershipDto | null }) {
  const inProgress = membership && (membership.current || membership.status === 'incomplete');
  if (!membership || !inProgress) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-cracha border border-linha bg-cracha p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-extrabold tracking-apertado">Clube Rolezeiro</h2>
          <p className="text-sm text-nevoa">
            {membership
              ? 'Sua assinatura foi encerrada.'
              : 'Pré-venda com ingressos separados e desconto na taxa de serviço.'}
          </p>
        </div>
        <Link href="/clube" className={buttonClasses('quiet')}>
          {membership ? 'Assinar de novo' : 'Conhecer o clube'}
        </Link>
      </section>
    );
  }

  const { plan, feeDiscount } = membership;
  const withinWithdrawal =
    membership.withdrawalDeadline !== null && new Date(membership.withdrawalDeadline) > new Date();
  const discountUsedUp = feeDiscount.ticketsUsed >= feeDiscount.monthlyTickets;
  const discountProgress =
    feeDiscount.monthlyTickets > 0
      ? Math.min(100, Math.round((feeDiscount.ticketsUsed / feeDiscount.monthlyTickets) * 100))
      : 0;

  return (
    <section className="flex min-w-0 flex-col gap-5 rounded-cracha border border-linha bg-cracha p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-extrabold tracking-apertado">Clube Rolezeiro</h2>
        <StatusBadge status={membershipStatusLabel(membership)} />
      </div>

      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <dt className="text-xs font-semibold text-nevoa uppercase">Plano</dt>
          <dd className="font-semibold">
            {plan.name} · {billingIntervalLabels[plan.billingInterval]}
          </dd>
          <dd className="font-mono text-sm text-nevoa">
            {formatCents(plan.priceCents)} por {plan.billingInterval === 'year' ? 'ano' : 'mês'}
          </dd>
        </div>
        {membership.currentPeriodEnd ? (
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-semibold text-nevoa uppercase">
              {membership.cancelAtPeriodEnd ? 'Vale até' : 'Próxima cobrança'}
            </dt>
            <dd className="font-semibold">{formatLongDate(membership.currentPeriodEnd)}</dd>
            {membership.cancelAtPeriodEnd ? (
              <dd className="text-sm text-nevoa">Depois disso, a assinatura não renova.</dd>
            ) : null}
          </div>
        ) : null}
      </dl>

      {membership.status === 'incomplete' ? (
        <p className="rounded-xl bg-holofote-claro px-4 py-3 text-sm">
          Estamos aguardando a confirmação do pagamento. As vantagens começam assim que ele for
          aprovado.
        </p>
      ) : null}
      {membership.status === 'past_due' ? (
        <p role="alert" className="rounded-xl bg-alerta-claro px-4 py-3 text-sm text-alerta">
          A última cobrança não foi aprovada. Atualize o cartão em Gerenciar assinatura para manter
          as vantagens.
        </p>
      ) : null}

      {membership.current ? (
        <div className="flex flex-col gap-2 rounded-xl bg-camarim p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-semibold">Desconto na taxa este mês</span>
            <span className="font-mono text-sm">
              {Math.min(feeDiscount.ticketsUsed, feeDiscount.monthlyTickets)} de{' '}
              {feeDiscount.monthlyTickets} ingressos
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-linha" aria-hidden="true">
            <div
              className="h-full rounded-full bg-holofote"
              style={{ width: `${discountProgress}%` }}
            />
          </div>
          <span className="text-xs text-nevoa">
            {discountUsedUp
              ? plan.feeDiscountOverflowBasisPoints > 0
                ? `Limite do mês usado. Os próximos ingressos têm ${formatPercentFromBasisPoints(plan.feeDiscountOverflowBasisPoints)} de desconto na taxa.`
                : 'Limite do mês usado. O desconto volta no mês que vem.'
              : `${formatPercentFromBasisPoints(plan.feeDiscountBasisPoints)} de desconto na taxa de serviço em cada ingresso, até o limite do mês.`}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col gap-4">
        <MembershipPortalForm />
        {withinWithdrawal ? (
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-alerta">Cancelar</summary>
            <div className="flex flex-col gap-3 pt-4">
              <p className="text-sm text-grafite-suave">
                Até {formatLongDate(membership.withdrawalDeadline!)} você pode desistir com o valor
                integral de volta (direito de arrependimento). O cancelamento vale na hora: as
                vantagens acabam agora e o valor pago é estornado no cartão.
              </p>
              <MembershipWithdrawalForm />
            </div>
          </details>
        ) : (
          <p className="text-sm text-nevoa">
            Para cancelar, use Gerenciar assinatura. O clube continua valendo até o fim do período
            pago e não renova.
          </p>
        )}
      </div>
    </section>
  );
}

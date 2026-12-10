import type { Metadata } from 'next';
import { Suspense } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { SectionHeading } from '@/components/site/section-heading';
import { ClubIcon, type IconName } from './benefit-icons';
import { MemberPassArt } from './member-pass-art';
import { MembershipCall, MembershipCallFallback } from './membership-call';

export const metadata: Metadata = {
  title: 'Clube Rolezeiro',
  description:
    'Assinatura para quem vai a eventos todo mês: prioridade na fila virtual, pré-venda com ingressos separados e desconto na taxa de serviço.',
};

export default function ClubPage() {
  return (
    <main className="largura-site flex flex-col gap-16 px-4 py-10 sm:gap-20 sm:px-6">
      <Hero />
      <Benefits />
      <HowItWorks />
      <Plans />
      <Questions />
    </main>
  );
}

function ComingSoonBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-linha bg-cracha px-3 py-1.5 text-xs font-semibold text-grafite-suave ${className}`}
    >
      <span className="size-2 rounded-full bg-holofote" aria-hidden="true" />
      Assinaturas abrem em breve
    </span>
  );
}

function Hero() {
  return (
    <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12">
      <div className="flex flex-col items-start justify-center gap-6">
        <ComingSoonBadge />
        <h1 className="font-display text-5xl leading-[0.92] font-extrabold tracking-apertado sm:text-6xl xl:text-7xl">
          Clube <span className="text-holofote-escuro">Rolezeiro</span>
        </h1>
        <p className="max-w-xl text-lg text-grafite-suave sm:text-xl">
          Para quem vai a eventos todo mês: prioridade na fila virtual, pré-venda com ingressos
          separados e desconto na taxa de serviço.
        </p>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <a href="#planos" className={`${buttonClasses('primary')} min-h-11 px-5`}>
            Ver planos e preços
          </a>
          <a href="#como-funciona" className={`${buttonClasses('quiet')} min-h-11 px-5`}>
            Como funciona
          </a>
        </div>
        <ul className="grid w-full max-w-xl grid-cols-3 gap-4 border-t border-linha pt-6">
          <HeroFact value="R$ 12,90" label="por mês, no plano de entrada" />
          <HeroFact value="7 dias" label="para desistir com reembolso integral" />
          <HeroFact value="Sem multa" label="para cancelar, direto na sua conta" />
        </ul>
      </div>
      <MemberPassArt />
    </section>
  );
}

function HeroFact({ value, label }: { value: string; label: string }) {
  return (
    <li className="flex flex-col gap-1">
      <strong className="font-display text-xl leading-tight font-extrabold tracking-apertado sm:text-2xl">
        {value}
      </strong>
      <span className="text-xs text-nevoa sm:text-sm">{label}</span>
    </li>
  );
}

function Benefits() {
  return (
    <section className="flex flex-col gap-6" aria-labelledby="vantagens">
      <div id="vantagens">
        <SectionHeading
          title="O que o clube oferece"
          description="Cada vantagem tem uma regra clara, aplicada pelo sistema na hora da compra."
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <FeatureCard
          icon="queue"
          title="Prioridade na fila virtual"
          description="Nas vendas com fila, membros entram numa faixa própria. A cada minuto, uma parte das vagas de compra é reservada para essa faixa, sem parar a fila geral."
        >
          <QueueLanes />
        </FeatureCard>
        <FeatureCard
          icon="presale"
          title="Pré-venda com ingressos separados"
          description="Nos eventos participantes, a produtora separa uma cota de ingressos só para membros, vendida antes da abertura geral. Ela não disputa o estoque do público."
        >
          <PresaleTimeline />
        </FeatureCard>
        <FeatureCard
          icon="discount"
          title="Desconto na taxa de serviço"
          description="De 50% a 100% de desconto na taxa, conforme o plano, em qualquer evento do MeuRolê. O valor aparece no resumo do pedido antes de pagar."
        >
          <FeeReceipt />
        </FeatureCard>
      </div>
      <ul className="grid gap-x-8 gap-y-1 rounded-cracha border border-linha bg-cracha px-5 py-3 sm:grid-cols-2 sm:px-6">
        {perks.map((perk) => (
          <li
            key={perk.title}
            className="flex gap-4 border-b border-linha py-4 last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-holofote-claro text-holofote-escuro">
              <ClubIcon name={perk.icon} />
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="font-bold">{perk.title}</h3>
              <p className="text-sm text-nevoa">{perk.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const perks: { icon: IconName; title: string; description: string }[] = [
  {
    icon: 'refund',
    title: 'Taxa devolvida em reembolsos',
    description:
      'Quando um reembolso é aprovado, a taxa de serviço volta junto, mesmo que a política do evento não a devolva.',
  },
  {
    icon: 'birthday',
    title: 'Mês do aniversário',
    description: 'Um pedido com taxa zero no mês em que você faz aniversário, em qualquer evento.',
  },
  {
    icon: 'announcement',
    title: 'Avisos antes de todo mundo',
    description:
      'Os eventos novos das produtoras participantes chegam primeiro para membros, com a data da pré-venda.',
  },
  {
    icon: 'transfer',
    title: 'Transferência sem custo',
    description:
      'Quando a transferência de ingressos chegar ao MeuRolê, passar um ingresso para outra pessoa não terá taxa para membros.',
  },
  {
    icon: 'shield',
    title: 'Menos espaço para cambista',
    description:
      'Uma assinatura por CPF, ingressos nominais na pré-venda e limite por evento. A vantagem fica com quem vai ao evento.',
  },
];

function FeatureCard({
  icon,
  title,
  description,
  children,
}: {
  icon: IconName;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <article className="flex flex-col gap-5 rounded-cracha border border-linha bg-cracha p-5 sm:p-6">
      <span className="flex size-12 items-center justify-center rounded-xl bg-cortina text-papel">
        <ClubIcon name={icon} className="size-7" />
      </span>
      <div className="flex flex-col gap-2">
        <h3 className="font-display text-xl font-extrabold tracking-apertado sm:text-2xl">
          {title}
        </h3>
        <p className="text-nevoa">{description}</p>
      </div>
      <div className="mt-auto rounded-xl border border-linha bg-camarim p-4" aria-hidden="true">
        {children}
      </div>
    </article>
  );
}

function QueueLanes() {
  return (
    <div className="flex flex-col gap-3 text-xs">
      <LaneRow label="Faixa de membros" filled={5} highlight />
      <LaneRow label="Fila geral" filled={3} />
      <p className="font-mono text-[0.7rem] text-nevoa">
        As duas faixas andam ao mesmo tempo. A fatia de membros é definida pela produtora, até
        metade das vagas.
      </p>
    </div>
  );
}

function LaneRow({
  label,
  filled,
  highlight,
}: {
  label: string;
  filled: number;
  highlight?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-semibold text-grafite-suave">{label}</span>
      <div className="flex gap-1">
        {Array.from({ length: 8 }, (_, index) => (
          <span
            key={index}
            className={`h-2.5 flex-1 rounded-full ${
              index < filled ? (highlight ? 'bg-holofote' : 'bg-nevoa') : 'bg-linha'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function PresaleTimeline() {
  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex overflow-hidden rounded-lg font-semibold">
        <span className="flex-[2] bg-holofote px-2.5 py-2 text-tinta">Pré-venda Rolezeiro</span>
        <span className="flex-[3] bg-areia px-2.5 py-2 text-grafite-suave">Venda geral</span>
      </div>
      <div className="flex justify-between font-mono text-[0.7rem] text-nevoa">
        <span>ter 10h</span>
        <span>qui 10h</span>
        <span>até o evento</span>
      </div>
      <p className="font-mono text-[0.7rem] text-nevoa">
        Até 2 ou 4 ingressos por evento, conforme o plano.
      </p>
    </div>
  );
}

function FeeReceipt() {
  return (
    <dl className="flex flex-col gap-1.5 font-mono text-xs">
      <ReceiptLine label="Ingresso" value="R$ 100,00" />
      <ReceiptLine label="Taxa de serviço" value="R$ 12,00" />
      <ReceiptLine label="Desconto Rolezeiro" value="− R$ 6,00" accent />
      <div className="mt-1 border-t border-dashed border-linha pt-2">
        <ReceiptLine label="Total" value="R$ 106,00" strong />
      </div>
    </dl>
  );
}

function ReceiptLine({
  label,
  value,
  accent,
  strong,
}: {
  label: string;
  value: string;
  accent?: boolean;
  strong?: boolean;
}) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? 'font-bold text-grafite' : ''}`}>
      <dt className={accent ? 'text-holofote-escuro' : strong ? '' : 'text-nevoa'}>{label}</dt>
      <dd className={accent ? 'font-semibold text-holofote-escuro' : ''}>{value}</dd>
    </div>
  );
}

const steps = [
  {
    title: 'Escolha o plano',
    description:
      'Mensal ou anual, no cartão. A assinatura fica ligada ao seu CPF e começa a valer assim que o pagamento é confirmado.',
  },
  {
    title: 'Compre como sempre',
    description:
      'Na página do evento, a pré-venda Rolezeiro aparece com data e horário. Nas vendas com fila, você entra na faixa de membros sem fazer nada.',
  },
  {
    title: 'Veja o desconto antes de pagar',
    description:
      'O resumo do pedido mostra a taxa com o desconto aplicado e quanto ainda resta do limite do mês.',
  },
];

function HowItWorks() {
  return (
    <section id="como-funciona" className="flex scroll-mt-24 flex-col gap-6">
      <SectionHeading title="Como funciona" />
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="relative flex gap-4 rounded-cracha border border-linha bg-cracha p-5 sm:p-6 md:flex-col"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-holofote font-display text-xl font-extrabold text-tinta">
              {index + 1}
            </span>
            <div className="flex flex-col gap-1.5">
              <h3 className="font-display text-xl font-extrabold tracking-apertado">
                {step.title}
              </h3>
              <p className="text-nevoa">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const plans = [
  {
    name: 'Rolezeiro',
    monthly: 'R$ 12,90',
    yearly: 'R$ 129 por ano, o equivalente a R$ 10,75 por mês',
    summary: 'Para quem vai a um ou dois eventos por mês.',
    features: [
      'Prioridade na fila virtual',
      'Pré-venda Rolezeiro: até 2 ingressos por evento',
      '50% de desconto na taxa de serviço, em até 6 ingressos por mês',
      'Taxa devolvida em reembolsos',
      'Taxa zero em um pedido no mês do aniversário',
    ],
    featured: false,
  },
  {
    name: 'Rolezeiro Mais',
    monthly: 'R$ 24,90',
    yearly: 'R$ 249 por ano, o equivalente a R$ 20,75 por mês',
    summary: 'Para quem compra para o grupo e vai com frequência.',
    features: [
      'Tudo do Rolezeiro',
      'Pré-venda Rolezeiro: até 4 ingressos por evento',
      'Taxa de serviço zerada em até 8 ingressos por mês, e 50% de desconto depois disso',
      'Prazo de reembolso maior nos eventos que oferecem',
    ],
    featured: true,
  },
];

function Plans() {
  return (
    <section id="planos" className="flex scroll-mt-24 flex-col gap-6">
      <SectionHeading
        title="Planos"
        description="Preços previstos para o lançamento. O plano anual sai cerca de dois meses mais barato."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {plans.map((plan) => (
          <article
            key={plan.name}
            className={`relative flex flex-col gap-6 overflow-hidden rounded-cracha p-6 sm:p-8 ${
              plan.featured
                ? 'bg-cortina text-papel shadow-cordao'
                : 'border border-linha bg-cracha'
            }`}
          >
            {plan.featured ? (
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
                {plan.featured ? (
                  <span className="rounded-full bg-holofote px-2.5 py-1 text-xs font-bold text-tinta">
                    Mais vantagens
                  </span>
                ) : null}
              </div>
              <p className={plan.featured ? 'text-papel/75' : 'text-nevoa'}>{plan.summary}</p>
            </div>
            <div className="relative flex flex-col gap-1">
              <p className="flex items-baseline gap-1.5">
                <span className="font-display text-5xl font-extrabold tracking-apertado">
                  {plan.monthly}
                </span>
                <span className={plan.featured ? 'text-papel/75' : 'text-nevoa'}>por mês</span>
              </p>
              <p className={`text-sm ${plan.featured ? 'text-papel/75' : 'text-nevoa'}`}>
                ou {plan.yearly}
              </p>
            </div>
            <ul className="relative flex flex-col gap-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-3">
                  <ClubIcon
                    name="check"
                    className={`mt-0.5 size-5 shrink-0 ${plan.featured ? 'text-holofote' : 'text-holofote-escuro'}`}
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <div
              className={`relative mt-auto flex min-h-11 items-center justify-center rounded-xl border-2 border-dashed px-4 py-2.5 text-sm font-bold ${
                plan.featured ? 'border-papel/30 text-papel/80' : 'border-linha text-nevoa'
              }`}
            >
              Assinaturas abrem em breve
            </div>
          </article>
        ))}
      </div>
      <div className="flex flex-col gap-4 rounded-cracha border border-linha bg-cracha p-5 sm:p-6">
        <Suspense fallback={<MembershipCallFallback />}>
          <MembershipCall />
        </Suspense>
        <p className="text-xs text-nevoa">
          Cobrança no cartão com renovação automática. Cancele quando quiser pela sua conta; nos
          primeiros 7 dias, o cancelamento devolve o valor integral. Valores e regras podem mudar
          até o lançamento.
        </p>
      </div>
    </section>
  );
}

const questions = [
  {
    question: 'Como eu cancelo?',
    answer:
      'Pela sua conta, a qualquer momento, sem falar com atendimento. A assinatura continua valendo até o fim do período já pago e não renova. Se cancelar nos primeiros 7 dias da primeira assinatura, você recebe o valor integral de volta.',
  },
  {
    question: 'Quais eventos participam?',
    answer:
      'O desconto na taxa e a taxa devolvida em reembolsos valem em qualquer evento do MeuRolê. A pré-venda com ingressos separados e a prioridade na fila dependem da produtora: só existem nos eventos em que ela aderiu ao clube, e a página do evento mostra isso.',
  },
  {
    question: 'Como funciona a prioridade na fila?',
    answer:
      'Nas vendas com fila virtual, membros esperam numa faixa própria. A cada minuto, a fila libera um número de pessoas para comprar, e uma parte dessas vagas é reservada para a faixa de membros (definida pela produtora, no máximo metade). A fila geral continua andando o tempo todo. A prioridade não garante ingresso: se o estoque acabar, acaba para todos.',
  },
  {
    question: 'Quantos ingressos posso comprar?',
    answer:
      'Na pré-venda Rolezeiro, até 2 ingressos por evento no plano Rolezeiro e até 4 no Rolezeiro Mais, sempre nominais (com nome e CPF de quem vai usar). O limite por CPF definido pelo evento continua valendo. O desconto na taxa vale para até 6 ou 8 ingressos por mês, conforme o plano.',
  },
  {
    question: 'O desconto vale junto com a meia-entrada?',
    answer:
      'Sim. A meia-entrada é um direito garantido por lei e não muda: o desconto do clube é sobre a taxa de serviço, não sobre o preço do ingresso.',
  },
  {
    question: 'Posso dividir a assinatura com outra pessoa?',
    answer:
      'Não. A assinatura é ligada a um CPF e a uma conta. Você pode comprar ingressos para acompanhantes, dentro dos limites do plano.',
  },
];

function Questions() {
  return (
    <section className="flex flex-col gap-6">
      <SectionHeading title="Perguntas frequentes" />
      <div className="divide-y divide-linha rounded-cracha border border-linha bg-cracha px-5 sm:px-6">
        {questions.map((item) => (
          <details key={item.question} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 font-bold [&::-webkit-details-marker]:hidden">
              {item.question}
              <ClubIcon
                name="chevron"
                className="size-5 shrink-0 text-nevoa transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="max-w-3xl pb-5 text-grafite-suave">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

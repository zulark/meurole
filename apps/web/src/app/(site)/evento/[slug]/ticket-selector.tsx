'use client';

import {
  availabilityLabels,
  formatCents,
  formatSessionDate,
  maskCpfInput,
  statusLabelOf,
} from '@meurole/brand';
import type { PublicEventDetailDto, QueueStatusDto } from '@meurole/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { BigDate } from '@/components/big-date';
import { buttonClasses } from '@/components/button-classes';
import { QuantityStepper } from '@/components/site/quantity-stepper';
import { StatusBadge } from '@/components/status-badge';
import { continueFromQueue, startCheckout, type CheckoutResult, type OrderBody } from './actions';

type PublicSession = PublicEventDetailDto['sessions'][number];
type Quantities = Record<string, { full: number; half: number }>;

const QUEUE_POLL_MS = 3_000;

type PublicSalesWindow = PublicSession['salesWindows'][number];

function isOpen(salesWindow: PublicSalesWindow, now: Date) {
  return new Date(salesWindow.startsAt) <= now && new Date(salesWindow.endsAt) > now;
}

// Sem código para digitar, a venda geral vem primeiro, depois a pré-venda Rolezeiro.
const windowPreference: Record<PublicSalesWindow['kind'], number> = {
  public: 0,
  members: 1,
  code: 2,
  list: 2,
};

export function TicketSelector({
  event,
  signedIn,
  isMember,
}: {
  event: PublicEventDetailDto;
  signedIn: boolean;
  isMember: boolean;
}) {
  const router = useRouter();
  const sessions = event.sessions.filter((session) => session.status === 'scheduled');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const selectedSession =
    sessions.find((session) => session.id === selectedSessionId) ?? sessions[0] ?? null;
  const [quantities, setQuantities] = useState<Quantities>({});
  const [holders, setHolders] = useState<Record<number, { name: string; cpf: string }>>({});
  const [accessCode, setAccessCode] = useState('');
  const [queueStatus, setQueueStatus] = useState<QueueStatusDto | null>(null);
  const [failure, setFailure] = useState<{ message: string; code: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const pendingBody = useRef<OrderBody | null>(null);

  // Data fixa por renderização, para a janela de venda não mudar no meio da escolha.
  const [now] = useState(() => new Date());
  const sessionWindows = selectedSession?.salesWindows ?? [];
  // A pré-venda Rolezeiro aparece para todos, mas só membros compram nela.
  const usableWindows = sessionWindows.filter(
    (salesWindow) => salesWindow.kind !== 'members' || isMember,
  );
  const openWindows = usableWindows.filter((salesWindow) => isOpen(salesWindow, now));
  const memberPresales = sessionWindows.filter((salesWindow) => salesWindow.kind === 'members');
  const memberPresaleOpen = memberPresales.some((salesWindow) => isOpen(salesWindow, now));
  const nextOpening = usableWindows
    .map((salesWindow) => salesWindow.startsAt)
    .filter((startsAt) => new Date(startsAt) > now)
    .sort()[0];
  const selectedLines = (selectedSession?.ticketTypes ?? []).flatMap((ticketType) => {
    const quantity = quantities[ticketType.id] ?? { full: 0, half: 0 };
    return [
      ...Array.from({ length: quantity.full }, () => ({
        ticketType,
        priceVariant: 'full' as const,
      })),
      ...Array.from({ length: quantity.half }, () => ({
        ticketType,
        priceVariant: 'half' as const,
      })),
    ];
  });
  const selectedTypeIds = [...new Set(selectedLines.map((line) => line.ticketType.id))];
  const chosenWindow =
    openWindows
      .filter((salesWindow) =>
        selectedTypeIds.every((typeId) => salesWindow.ticketTypeIds.includes(typeId)),
      )
      .sort((first, second) => windowPreference[first.kind] - windowPreference[second.kind])[0] ??
    null;
  const requiresHolders = event.requiresNominalTickets || chosenWindow?.kind === 'members';
  const subtotalCents = selectedLines.reduce((total, line) => {
    const lot = line.ticketType.currentLot;
    if (!lot) return total;
    return (
      total +
      (line.priceVariant === 'half' ? (lot.halfPriceCents ?? lot.priceCents) : lot.priceCents)
    );
  }, 0);
  // Mesma conta da API: ingresso gratuito não paga taxa.
  const feePerTicketCents = (priceCents: number) =>
    priceCents === 0
      ? 0
      : Math.round((priceCents * event.serviceFeeBasisPoints) / 10_000) +
        event.serviceFeeFixedCents;
  const feesCents = selectedLines.reduce((total, line) => {
    const lot = line.ticketType.currentLot;
    if (!lot) return total;
    const price =
      line.priceVariant === 'half' ? (lot.halfPriceCents ?? lot.priceCents) : lot.priceCents;
    return total + feePerTicketCents(price);
  }, 0);

  function handle(result: CheckoutResult) {
    if (result.kind === 'order') {
      setQueueStatus(null);
      router.push(`/pedido/${result.orderId}`);
      return;
    }
    if (result.kind === 'queue') {
      setQueueStatus(result.status);
      return;
    }
    setQueueStatus(null);
    setFailure({ message: result.message, code: result.code });
  }

  useEffect(() => {
    if (queueStatus?.state !== 'waiting') return;
    const timer = setInterval(async () => {
      if (!pendingBody.current) return;
      handle(await continueFromQueue(pendingBody.current));
    }, QUEUE_POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queueStatus?.state]);

  function submit() {
    if (!selectedSession || !chosenWindow) return;
    const body: OrderBody = {
      sessionId: selectedSession.id,
      salesWindowId: chosenWindow.id,
      ...(chosenWindow.kind === 'code' ? { accessCode: accessCode.trim() } : {}),
      tickets: selectedLines.map((line, index) => ({
        ticketTypeId: line.ticketType.id,
        priceVariant: line.priceVariant,
        ...(requiresHolders ? { holder: holders[index] ?? { name: '', cpf: '' } } : {}),
      })),
    };
    pendingBody.current = body;
    setFailure(null);
    startTransition(async () => handle(await startCheckout(body)));
  }

  if (!selectedSession)
    return (
      <p className="rounded-2xl bg-areia p-5 text-nevoa">Este evento não tem sessões futuras.</p>
    );

  const loginHref = `/entrar?next=${encodeURIComponent(`/evento/${event.slug}`)}`;

  return (
    <div className="flex flex-col gap-5">
      {sessions.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Datas">
          {sessions.map((session) => {
            const isSelected = session.id === selectedSession.id;
            return (
              <button
                key={session.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => {
                  setSelectedSessionId(session.id);
                  setQuantities({});
                }}
                className={`min-h-11 rounded-xl px-4 py-2 transition-colors ${
                  isSelected ? 'bg-grafite text-camarim' : 'bg-areia hover:bg-linha'
                }`}
              >
                <BigDate isoDate={session.startsAt} className="text-xl" />
              </button>
            );
          })}
        </div>
      ) : null}

      <p className="text-sm text-nevoa">
        {formatSessionDate(selectedSession.startsAt, event.timezone)}
        {selectedSession.doorsOpenAt
          ? ` · portões ${formatSessionDate(selectedSession.doorsOpenAt, event.timezone)}`
          : ''}
      </p>

      {memberPresales.length > 0 ? (
        <MemberPresaleNotice
          presales={memberPresales}
          isMember={isMember}
          now={now}
          timezone={event.timezone}
        />
      ) : null}

      {openWindows.length === 0 ? (
        <p className="rounded-xl bg-areia p-4 text-sm text-grafite-suave">
          {nextOpening
            ? `${memberPresales.length > 0 && !isMember ? 'A venda geral abre' : 'As vendas abrem'} em ${formatSessionDate(nextOpening, event.timezone)}.`
            : memberPresales.length > 0 && !isMember
              ? 'A venda geral desta sessão ainda não está aberta.'
              : 'As vendas desta sessão não estão abertas agora.'}
        </p>
      ) : null}

      {/* Botões do contador com 44px de alvo de toque. */}
      <ul className="flex flex-col gap-3 [&_[role=group]_button]:size-11">
        {selectedSession.ticketTypes.map((ticketType) => {
          const lot = ticketType.currentLot;
          const quantity = quantities[ticketType.id] ?? { full: 0, half: 0 };
          const hasStock =
            lot !== null &&
            (ticketType.availability === 'available' || ticketType.availability === 'low');
          const isOnSale =
            hasStock &&
            openWindows.some((salesWindow) => salesWindow.ticketTypeIds.includes(ticketType.id));
          const soldWindows = sessionWindows.filter((salesWindow) =>
            salesWindow.ticketTypeIds.includes(ticketType.id),
          );
          const onlyInMemberPresale =
            soldWindows.length > 0 &&
            soldWindows.every((salesWindow) => salesWindow.kind === 'members');
          const remainingForOrder = ticketType.maxPerOrder - quantity.full - quantity.half;
          const update = (variant: 'full' | 'half', value: number) =>
            setQuantities((current) => ({
              ...current,
              [ticketType.id]: { ...quantity, [variant]: value },
            }));
          return (
            <li
              key={ticketType.id}
              className="flex flex-col gap-3 rounded-2xl border border-linha bg-cracha p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="font-display text-lg font-extrabold tracking-apertado">
                    {ticketType.name}
                  </span>
                  {lot ? <span className="font-mono text-xs text-nevoa">{lot.name}</span> : null}
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {onlyInMemberPresale ? <MemberPresaleBadge /> : null}
                  <StatusBadge
                    status={statusLabelOf(availabilityLabels, ticketType.availability)}
                  />
                </div>
              </div>
              {ticketType.description ? (
                <p className="text-sm text-grafite-suave">{ticketType.description}</p>
              ) : null}
              {onlyInMemberPresale && hasStock && !isMember && memberPresaleOpen ? (
                <p className="border-t border-linha pt-3 text-sm text-grafite-suave">
                  Só para membros do Clube Rolezeiro.{' '}
                  <Link href="/clube" className="font-semibold underline underline-offset-2">
                    Conhecer o clube
                  </Link>
                </p>
              ) : null}
              {lot && isOnSale ? (
                <div className="flex flex-col gap-3 border-t border-linha pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-sm font-semibold">Inteira</span>
                      <span className="block font-mono text-sm text-nevoa">
                        {formatCents(lot.priceCents)}
                      </span>
                    </div>
                    <QuantityStepper
                      label={`${ticketType.name} inteira`}
                      value={quantity.full}
                      max={quantity.full + Math.max(0, remainingForOrder)}
                      onChange={(value) => update('full', value)}
                    />
                  </div>
                  {ticketType.halfPriceEnabled && lot.halfPriceCents !== null ? (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="text-sm font-semibold">Meia-entrada</span>
                        <span className="block font-mono text-sm text-nevoa">
                          {formatCents(lot.halfPriceCents)}
                        </span>
                      </div>
                      <QuantityStepper
                        label={`${ticketType.name} meia`}
                        value={quantity.half}
                        max={quantity.half + Math.max(0, remainingForOrder)}
                        onChange={(value) => update('half', value)}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {chosenWindow?.kind === 'code' ? (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Código de acesso ({chosenWindow.name})
          <input
            value={accessCode}
            onChange={(changeEvent) => setAccessCode(changeEvent.target.value.toUpperCase())}
            className="h-11 rounded-xl border border-linha bg-cracha px-4 font-mono text-base uppercase"
            autoComplete="off"
          />
        </label>
      ) : null}

      {requiresHolders && selectedLines.length > 0 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-semibold">
            {event.requiresNominalTickets
              ? 'Titulares: este evento exige nome e CPF em cada ingresso.'
              : 'Titulares: na Pré-venda Rolezeiro, cada ingresso leva nome e CPF de quem vai usar.'}
          </legend>
          {selectedLines.map((line, index) => (
            <div
              key={`${line.ticketType.id}-${index}`}
              className="grid gap-2 rounded-xl bg-areia p-3 sm:grid-cols-2"
            >
              <span className="text-xs font-semibold text-nevoa sm:col-span-2">
                Ingresso {index + 1} · {line.ticketType.name}
                {line.priceVariant === 'half' ? ' (meia)' : ''}
              </span>
              <input
                aria-label={`Nome do titular do ingresso ${index + 1}`}
                placeholder="Nome completo"
                value={holders[index]?.name ?? ''}
                onChange={(changeEvent) =>
                  setHolders((current) => ({
                    ...current,
                    [index]: { name: changeEvent.target.value, cpf: current[index]?.cpf ?? '' },
                  }))
                }
                className="h-11 rounded-lg border border-linha bg-cracha px-3 text-base sm:text-sm"
              />
              <input
                aria-label={`CPF do titular do ingresso ${index + 1}`}
                placeholder="CPF"
                inputMode="numeric"
                value={holders[index]?.cpf ?? ''}
                onChange={(changeEvent) =>
                  setHolders((current) => ({
                    ...current,
                    [index]: {
                      name: current[index]?.name ?? '',
                      cpf: maskCpfInput(changeEvent.target.value),
                    },
                  }))
                }
                className="h-11 rounded-lg border border-linha bg-cracha px-3 font-mono text-base sm:text-sm"
              />
            </div>
          ))}
        </fieldset>
      ) : null}

      {queueStatus ? (
        <div className="flex flex-col gap-1 rounded-2xl bg-holofote-claro p-5" role="status">
          <span className="text-sm font-semibold text-holofote-escuro">Você está na fila</span>
          <span className="font-display text-numero font-extrabold tracking-apertado">
            {queueStatus.position !== null ? `${queueStatus.position}º` : '…'}
          </span>
          <span className="text-sm text-grafite-suave">
            Mantenha esta página aberta. Quando chegar sua vez, o pedido é criado sozinho.
          </span>
        </div>
      ) : null}

      {failure ? (
        <div
          className="flex flex-col gap-2 rounded-xl bg-alerta-claro p-4 text-sm text-alerta"
          role="alert"
        >
          <span>{failure.message}</span>
          {failure.code === 'profile_incomplete' ? (
            <Link href="/conta?pendente=compra" className="font-bold underline">
              Completar meu cadastro
            </Link>
          ) : null}
          {failure.code === 'membership_required' ? (
            <Link href="/clube" className="font-bold underline">
              Conhecer o Clube Rolezeiro
            </Link>
          ) : null}
          {failure.code === 'legal_acceptance_required' ? (
            <Link href="/aceite" className="font-bold underline">
              Ver os termos
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between gap-3 border-t border-linha bg-camarim/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:gap-4 sm:rounded-2xl sm:border sm:bg-cracha sm:p-4">
        <div className="flex min-w-0 flex-col">
          <span className="text-xs leading-snug text-nevoa">
            {selectedLines.length > 0
              ? `${selectedLines.length} ${selectedLines.length === 1 ? 'ingresso' : 'ingressos'}${feesCents > 0 ? ` + ${formatCents(feesCents)} de taxa` : ''}`
              : 'Escolha seus ingressos'}
          </span>
          <span className="font-display text-2xl font-extrabold tracking-apertado">
            {formatCents(subtotalCents + feesCents)}
          </span>
        </div>
        {signedIn && !isMember && openWindows.length === 0 && memberPresaleOpen ? (
          <Link href="/clube" className={buttonClasses('primary')}>
            Conhecer o clube
          </Link>
        ) : signedIn ? (
          <button
            type="button"
            onClick={submit}
            disabled={
              selectedLines.length === 0 || !chosenWindow || Boolean(queueStatus) || isPending
            }
            className={`${buttonClasses('primary')} min-h-12 shrink-0`}
          >
            {isPending ? 'Reservando…' : 'Garantir ingresso'}
          </button>
        ) : (
          <Link href={loginHref} className={`${buttonClasses('primary')} min-h-12 shrink-0`}>
            Entrar para comprar
          </Link>
        )}
      </div>
    </div>
  );
}

function MemberPresaleBadge() {
  return (
    <span className="inline-flex items-center rounded-lg bg-cortina px-2.5 py-1 text-xs font-semibold text-papel">
      Pré-venda Rolezeiro
    </span>
  );
}

function MemberPresaleNotice({
  presales,
  isMember,
  now,
  timezone,
}: {
  presales: PublicSalesWindow[];
  isMember: boolean;
  now: Date;
  timezone: string;
}) {
  const anyOpen = presales.some((salesWindow) => isOpen(salesWindow, now));
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-linha bg-cracha p-4">
      <div className="flex flex-col gap-1.5">
        {presales.map((salesWindow) => (
          <div key={salesWindow.id} className="flex flex-wrap items-center gap-2">
            <MemberPresaleBadge />
            <span className="font-mono text-xs text-grafite-suave">
              {isOpen(salesWindow, now)
                ? `aberta até ${formatSessionDate(salesWindow.endsAt, timezone)}`
                : `${formatSessionDate(salesWindow.startsAt, timezone)} até ${formatSessionDate(salesWindow.endsAt, timezone)}`}
            </span>
          </div>
        ))}
      </div>
      {isMember ? (
        <p className="text-sm text-grafite-suave">
          {anyOpen
            ? 'Você é membro do clube: os ingressos desta pré-venda estão liberados para você.'
            : 'Você é membro do clube e pode comprar nesta pré-venda assim que ela abrir.'}
        </p>
      ) : (
        <p className="text-sm text-grafite-suave">
          Ingressos separados para membros do Clube Rolezeiro, vendidos antes da abertura geral.{' '}
          <Link href="/clube" className="font-semibold underline underline-offset-2">
            Conhecer o clube
          </Link>
        </p>
      )}
    </div>
  );
}

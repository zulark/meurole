'use client';

import { formatCountdown } from '@meurole/brand';
import type { PaymentSessionDto } from '@meurole/contracts';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { useTheme } from '@/components/theme-toggle';
import { useQrDataUrl } from '@/lib/hooks/use-qr-data-url';
import { useSecondsUntil } from '@/lib/hooks/use-seconds-until';
import { cancelOrder, startPayment } from './actions';

const POLL_MS = 3_000;
const stripeByKey = new Map<string, Promise<Stripe | null>>();

function stripeFor(publishableKey: string) {
  if (!stripeByKey.has(publishableKey)) stripeByKey.set(publishableKey, loadStripe(publishableKey));
  return stripeByKey.get(publishableKey)!;
}

// Enquanto o pedido aguarda pagamento, a página é recarregada do servidor a cada poucos
// segundos: a confirmação chega pelo webhook do Stripe, não pelo navegador.
export function OrderPolling({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}

export function ReservationTimer({ expiresAt }: { expiresAt: string }) {
  const seconds = useSecondsUntil(expiresAt);
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-holofote-claro p-4 sm:p-5">
      <span className="font-display text-numero font-extrabold tracking-apertado tabular-nums">
        {seconds === null ? '--:--' : formatCountdown(seconds)}
      </span>
      <span className="text-sm text-grafite-suave">
        para concluir o pagamento. Seus ingressos ficam reservados até lá.
      </span>
    </div>
  );
}

export function PaymentPanel({
  orderId,
  stripePublishableKey,
}: {
  orderId: string;
  stripePublishableKey: string | null;
}) {
  const [session, setSession] = useState<PaymentSessionDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pendingMethod, setPendingMethod] = useState<'pix' | 'card' | 'cancel' | null>(null);
  const [isPending, startTransition] = useTransition();
  const theme = useTheme();

  function choose(method: 'pix' | 'card') {
    setMessage(null);
    setPendingMethod(method);
    startTransition(async () => {
      const result = await startPayment(orderId, method);
      if ('session' in result) setSession(result.session);
      else setMessage(result.message);
      setPendingMethod(null);
    });
  }

  function cancel() {
    setPendingMethod('cancel');
    startTransition(async () => {
      const result = await cancelOrder(orderId);
      setMessage(result.message);
      setPendingMethod(null);
    });
  }

  return (
    <section className="flex flex-col gap-4" aria-labelledby="pagamento">
      <h2 id="pagamento" className="font-display text-2xl font-extrabold tracking-apertado">
        Pagamento
      </h2>

      {session?.method === 'pix' && session.pix ? (
        <PixInstructions pix={session.pix} />
      ) : session?.method === 'card' && session.clientSecret && stripePublishableKey ? (
        <Elements
          key={theme}
          stripe={stripeFor(stripePublishableKey)}
          options={{
            clientSecret: session.clientSecret,
            locale: 'pt-BR',
            appearance: {
              theme: theme === 'dark' ? 'night' : 'stripe',
              variables: {
                colorPrimary: '#ff5a1f',
                colorBackground: theme === 'dark' ? '#18181b' : '#ffffff',
                colorText: theme === 'dark' ? '#f3f2ef' : '#141416',
                borderRadius: '12px',
                fontFamily: 'system-ui, sans-serif',
              },
            },
          }}
        >
          <CardForm orderId={orderId} />
        </Elements>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => choose('pix')}
            disabled={isPending}
            className={`${buttonClasses('primary')} min-h-12`}
          >
            {pendingMethod === 'pix' ? 'Gerando Pix…' : 'Pagar com Pix'}
          </button>
          <button
            type="button"
            onClick={() => choose('card')}
            disabled={isPending || !stripePublishableKey}
            className={`${buttonClasses('secondary')} min-h-12`}
            title={stripePublishableKey ? undefined : 'Cartão indisponível neste ambiente'}
          >
            {pendingMethod === 'card' ? 'Abrindo…' : 'Pagar com cartão'}
          </button>
        </div>
      )}

      {session ? (
        <button
          type="button"
          onClick={() => setSession(null)}
          className="-my-2 self-start py-2 text-sm font-semibold text-nevoa underline hover:text-grafite"
        >
          Trocar forma de pagamento
        </button>
      ) : null}

      {message ? (
        <p className="rounded-xl bg-areia p-3 text-sm" role="status">
          {message}
        </p>
      ) : null}

      <button
        type="button"
        onClick={cancel}
        disabled={isPending}
        className="-my-2 self-start py-2 text-left text-sm font-semibold text-alerta hover:underline disabled:opacity-60"
      >
        {pendingMethod === 'cancel' ? 'Cancelando…' : 'Cancelar pedido e liberar os ingressos'}
      </button>
    </section>
  );
}

function PixInstructions({ pix }: { pix: NonNullable<PaymentSessionDto['pix']> }) {
  const generatedQr = useQrDataUrl(pix.qrImageUrl ? null : pix.qrCode);
  const [copied, setCopied] = useState(false);
  const qrSource = pix.qrImageUrl ?? generatedQr;
  return (
    <div className="flex flex-col items-center gap-4 rounded-cracha border border-linha bg-cracha p-5 text-center sm:p-6">
      {qrSource ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qrSource} alt="QR code do Pix" className="size-56 rounded-xl bg-cracha" />
      ) : (
        <div className="size-56 animate-pulse rounded-xl bg-areia" />
      )}
      <p className="text-sm text-nevoa">
        Abra o app do seu banco, escolha pagar com Pix e escaneie o código, ou use o copia e cola.
      </p>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(pix.qrCode);
          setCopied(true);
          setTimeout(() => setCopied(false), 2_000);
        }}
        className={`${buttonClasses('secondary')} min-h-12 w-full sm:w-auto`}
      >
        {copied ? 'Código copiado' : 'Copiar código Pix'}
      </button>
      <p className="text-xs text-nevoa">A confirmação aparece aqui sozinha, em poucos segundos.</p>
    </div>
  );
}

function CardForm({ orderId }: { orderId: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function pay(formEvent: React.FormEvent) {
    formEvent.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setMessage(null);
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/pedido/${orderId}` },
      redirect: 'if_required',
    });
    setSubmitting(false);
    setMessage(
      error
        ? (error.message ?? 'Pagamento recusado. Confira os dados ou use outro cartão.')
        : 'Pagamento enviado. Aguardando a confirmação do banco.',
    );
  }

  return (
    <form
      onSubmit={pay}
      className="flex flex-col gap-4 rounded-cracha border border-linha bg-cracha p-4 sm:p-5"
    >
      <PaymentElement options={{ layout: 'tabs' }} />
      <button
        type="submit"
        disabled={!stripe || submitting}
        className={`${buttonClasses('primary')} min-h-12`}
      >
        {submitting ? 'Processando…' : 'Pagar agora'}
      </button>
      {message ? (
        <p className="text-sm" role="status">
          {message}
        </p>
      ) : null}
    </form>
  );
}

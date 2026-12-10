import Link from 'next/link';
import { buttonClasses } from '@/components/button-classes';
import { SlideCopy, SlideKicker, SlideStub, SlideTitle } from './slide-copy';
import { Grain, Halftone, PixelMosaic, QrPattern } from './textures';

// Aviso sobre pagamento e ingresso: o QR se renova enquanto o slide está na tela.
export function SecureTicketSlide() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(100%_75%_at_50%_22%,#2c2c33_0%,#151518_50%,#09090b_100%)] md:bg-[radial-gradient(70%_120%_at_74%_40%,#2c2c33_0%,#151518_48%,#09090b_100%)]" />
      <PixelMosaic className="inset-0 h-full w-full -scale-x-100 text-papel/[0.045] md:scale-x-100" />
      <div className="pointer-events-none absolute -top-10 left-[30%] h-[140%] w-40 rotate-[28deg] bg-[linear-gradient(180deg,rgb(255_90_31/0.38),rgb(255_90_31/0.05)_70%,transparent)] blur-2xl md:left-[62%] md:w-56" />
      <div className="pointer-events-none absolute -top-10 left-[52%] h-[140%] w-10 rotate-[28deg] bg-[linear-gradient(180deg,rgb(247_246_243/0.18),transparent_70%)] blur-md md:left-[80%] md:w-16" />
      <Halftone
        className="bottom-0 left-0 hidden h-full w-1/2 text-holofote/15 md:block"
        originX={0}
        originY={1}
        reach={0.6}
      />

      <div className="absolute top-4 left-1/2 w-[7.5rem] -translate-x-1/2 sm:w-[8.5rem] md:top-1/2 md:left-[73%] md:w-[16.5cqw] md:-translate-y-1/2">
        <div className="hero-balanca -rotate-[4deg]">
          <PhoneTicket />
        </div>
        <PaymentChip
          label="Pix"
          detail="na hora"
          icon="instant"
          className="absolute top-[14%] -left-[70%] -rotate-[8deg] bg-holofote text-tinta md:-left-[52%]"
        />
        <PaymentChip
          label="Cartão"
          detail="crédito"
          icon="card"
          className="absolute top-[46%] -right-[72%] rotate-[6deg] bg-papel text-tinta md:-right-[56%]"
        />
      </div>

      <Grain className="z-[25]" />

      <SlideCopy
        className="text-papel"
        stub={
          <SlideStub>
            <Link href="/eventos" className={`${buttonClasses('primary')} min-h-11`}>
              Explorar eventos
            </Link>
            <span className="font-mono text-xs text-papel/65">Pix ou cartão</span>
          </SlideStub>
        }
      >
        <div
          className="absolute inset-x-0 -top-16 bottom-0 -z-10 bg-[linear-gradient(0deg,rgb(9_9_11/0.97)_0%,rgb(9_9_11/0.88)_calc(100%-4rem),rgb(9_9_11/0)_100%)] md:hidden"
          aria-hidden="true"
        />
        <SlideKicker>
          <span className="rounded-md bg-holofote px-2 py-0.5 text-tinta">Ingresso seguro</span>
        </SlideKicker>
        <SlideTitle className="max-w-[32rem] text-[1.75rem] md:max-w-[42cqw] md:text-[clamp(1.875rem,4.6cqw,4.5rem)]">
          O QR do ingresso muda a cada 30 segundos.
        </SlideTitle>
        <p className="hero-entra max-w-md text-sm text-papel/75 [--ordem:2] lg:text-base xl:text-lg">
          Pague com Pix ou cartão. Na entrada, só vale o código ao vivo no seu celular.
        </p>
      </SlideCopy>
    </>
  );
}

function PhoneTicket() {
  return (
    <div className="rounded-[1.75rem] bg-[#1d1d21] p-1.5 shadow-[0_30px_60px_-10px_rgb(0_0_0/0.8),inset_0_0_0_1px_rgb(255_255_255/0.1)] md:rounded-[3cqw] md:p-[0.9cqw]">
      <div className="relative flex aspect-[9/16] flex-col overflow-hidden rounded-[1.4rem] bg-papel text-tinta md:rounded-[2.3cqw]">
        <span className="absolute top-1.5 left-1/2 h-2.5 w-10 -translate-x-1/2 rounded-full bg-[#1d1d21] md:top-[0.9cqw] md:h-[1.4cqw] md:w-[5.5cqw]" />
        <div className="bg-cortina px-3 pt-6 pb-2.5 text-papel md:px-[1.4cqw] md:pt-[3.4cqw] md:pb-[1.4cqw]">
          <span className="block font-mono text-[0.4375rem] tracking-[0.2em] text-papel/70 md:text-[0.9cqw]">
            MEU INGRESSO
          </span>
          <span className="block font-display text-sm leading-none font-extrabold tracking-apertado md:text-[1.8cqw]">
            Pista · 2º lote
          </span>
        </div>

        <div className="relative mx-auto mt-3 aspect-square w-[72%] md:mt-[1.2cqw] md:w-[66%]">
          <QrPattern seed={3} className="hero-qr-antigo absolute inset-0 text-tinta" />
          <QrPattern seed={11} className="hero-qr-novo absolute inset-0 text-tinta opacity-0" />
        </div>

        <div className="mt-auto flex items-center justify-center gap-2 pb-2 md:gap-[1cqw] md:pb-[1.4cqw]">
          <svg
            viewBox="0 0 36 36"
            className="size-5 -rotate-90 md:size-[2.8cqw]"
            aria-hidden="true"
          >
            <circle
              cx="18"
              cy="18"
              r="15"
              fill="none"
              stroke="rgb(20 20 22 / 0.12)"
              strokeWidth="4"
            />
            <circle
              cx="18"
              cy="18"
              r="15"
              fill="none"
              stroke="var(--color-holofote)"
              strokeWidth="4"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray="100"
              className="hero-contagem"
              style={{ strokeDashoffset: 20 }}
            />
          </svg>
          <span className="flex flex-col font-mono text-[0.4375rem] leading-tight md:text-[0.9cqw]">
            <span className="opacity-60">NOVO CÓDIGO</span>
            <span className="font-semibold">a cada 30 s</span>
          </span>
        </div>

        <div className="relative border-t-2 border-dashed border-tinta/20 px-3 py-2 font-mono text-[0.4375rem] text-tinta/60 md:px-[1.4cqw] md:py-[1cqw] md:text-[0.9cqw]">
          <span className="absolute -top-2 -left-2 size-3.5 rounded-full bg-[#1d1d21]" />
          <span className="absolute -top-2 -right-2 size-3.5 rounded-full bg-[#1d1d21]" />
          Nº 4821 · NOMINAL
        </div>
      </div>
    </div>
  );
}

function PaymentChip({
  label,
  detail,
  icon,
  className = '',
}: {
  label: string;
  detail: string;
  icon: 'instant' | 'card';
  className?: string;
}) {
  return (
    <div
      className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 shadow-[0_16px_30px_-8px_rgb(0_0_0/0.65)] md:gap-[1cqw] md:px-[1.4cqw] md:py-[0.9cqw] ${className}`}
      aria-hidden="true"
    >
      {icon === 'instant' ? (
        <svg viewBox="0 0 20 20" className="size-3.5 shrink-0 md:size-[1.8cqw]" aria-hidden="true">
          <circle cx="10" cy="10" r="8.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M11 3.5L6 11h3.6L9 16.5 14 9h-3.6z" fill="currentColor" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 20 14"
          className="h-3 w-4 shrink-0 md:h-[1.4cqw] md:w-[2.2cqw]"
          aria-hidden="true"
        >
          <rect
            x="0.75"
            y="0.75"
            width="18.5"
            height="12.5"
            rx="2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M1 4.5h18" stroke="currentColor" strokeWidth="2" />
          <path d="M3.5 9.5h5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      )}
      <span className="flex flex-col leading-tight">
        <span className="text-xs font-bold md:text-[1.45cqw]">{label}</span>
        <span className="font-mono text-[0.5rem] opacity-70 md:text-[0.9cqw]">{detail}</span>
      </span>
    </div>
  );
}

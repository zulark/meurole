import Link from 'next/link';
import { buttonClasses } from '@/components/button-classes';
import { SlideCopy, SlideKicker, SlideStub, SlideTitle } from './slide-copy';
import { Grain, Guilloche, Halftone } from './textures';

const benefits = [
  'Prioridade na fila virtual',
  'Pré-venda com lote só para membros',
  'Descontos em ingressos',
  'E outras vantagens a caminho',
];

// Anúncio do Clube Rolezeiro: o cartão de membro pendurado no cordão, sobre guilhoché e raios de luz.
export function ClubSlide() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(110%_80%_at_50%_18%,#2f6457_0%,#1f3d36_42%,#0b1714_100%)] md:bg-[radial-gradient(80%_120%_at_76%_35%,#2f6457_0%,#1f3d36_40%,#0b1714_100%)]" />

      {/* Raios e guilhoché centrados no cartão. */}
      <div className="pointer-events-none absolute top-[24%] left-1/2 size-[46rem] -translate-1/2 rounded-full bg-[repeating-conic-gradient(from_4deg,rgb(247_246_243/0.075)_0deg_3deg,transparent_3deg_11deg)] [mask-image:radial-gradient(circle,#000_10%,transparent_62%)] md:top-1/2 md:left-[74%] md:size-[93cqw]" />
      <Guilloche className="top-[24%] left-1/2 w-[34rem] -translate-1/2 text-holofote/15 md:top-1/2 md:left-[74%] md:w-[70cqw]" />
      <Halftone
        className="bottom-0 left-0 h-3/5 w-full text-holofote/30 md:h-full md:w-1/2"
        originX={0}
        originY={1}
        reach={0.45}
      />
      <Halftone
        className="top-0 right-0 hidden h-2/3 w-1/3 text-papel/10 md:block"
        originX={1}
        originY={0}
        reach={0.7}
        maxRadius={2.4}
      />

      {/* Cartão de membro e o ingresso de pré-venda atrás dele. */}
      <div className="absolute top-[2.75rem] left-1/2 w-[7.75rem] -translate-x-[62%] md:top-1/2 md:left-[74%] md:w-[18cqw] md:-translate-y-[42%]">
        <div className="hero-balanca relative -rotate-[7deg]">
          <div
            className="absolute bottom-[calc(100%-1.1rem)] left-1/2 flex h-40 -translate-x-1/2 flex-col items-center"
            aria-hidden="true"
          >
            <div className="cordao w-6 flex-1 md:w-[2.4cqw]" />
            <svg viewBox="0 0 28 22" className="-mt-px h-[22px] w-7 shrink-0 text-papel/70">
              <rect x="4" y="0" width="20" height="9" rx="2" fill="currentColor" />
              <path d="M14 9v4" stroke="currentColor" strokeWidth="2.5" />
              <circle cx="14" cy="17" r="4" fill="none" stroke="currentColor" strokeWidth="2.5" />
            </svg>
          </div>

          <PresaleTicket className="absolute top-[18%] left-[62%] w-[88%] rotate-[15deg]" />
          <MemberCard />
        </div>

        <QueueChip className="absolute -bottom-[2.2cqw] -left-[74%] hidden lg:flex" />
      </div>

      <Stamp className="absolute top-4 right-4 size-[4.5rem] text-holofote md:top-[2cqw] md:right-[2.6cqw] md:size-[9cqw]" />

      <Grain className="z-[25]" />

      <SlideCopy
        className="text-papel"
        stub={
          <SlideStub>
            <Link
              href="/clube"
              className={`${buttonClasses('primary')} min-h-11 whitespace-nowrap`}
            >
              Conhecer o clube
            </Link>
            <span className="font-mono text-xs text-papel/70">Lançamento em breve</span>
          </SlideStub>
        }
      >
        <div
          className="absolute inset-x-0 -top-20 bottom-0 -z-10 bg-[linear-gradient(0deg,rgb(11_23_20/0.96)_0%,rgb(11_23_20/0.85)_calc(100%-5rem),rgb(11_23_20/0)_100%)] md:hidden"
          aria-hidden="true"
        />
        <SlideKicker>
          <span className="rounded-md bg-holofote px-2 py-0.5 text-tinta">Em breve</span>
          <span className="text-papel/75">Assinatura</span>
        </SlideKicker>
        <SlideTitle className="text-[2rem] md:text-[clamp(2.25rem,5.4cqw,5.25rem)]">
          Clube Rolezeiro
        </SlideTitle>
        <p className="hero-entra hidden max-w-md text-papel/80 [--ordem:2] lg:block xl:text-lg">
          Para quem está sempre saindo: entre antes, pague menos e garanta o seu lugar.
        </p>
        <ul className="hero-entra grid grid-cols-2 gap-x-4 gap-y-2 text-[0.8125rem] leading-snug [--ordem:3] md:max-w-lg md:gap-x-6 md:gap-y-2.5 md:text-sm">
          {benefits.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2">
              <svg
                viewBox="0 0 16 16"
                className="mt-0.5 size-3.5 shrink-0 text-holofote"
                aria-hidden="true"
              >
                <path
                  d="M8 0l2.1 5.9L16 8l-5.9 2.1L8 16l-2.1-5.9L0 8l5.9-2.1z"
                  fill="currentColor"
                />
              </svg>
              {benefit}
            </li>
          ))}
        </ul>
      </SlideCopy>
    </>
  );
}

function MemberCard() {
  return (
    <div className="relative aspect-[5/7] overflow-hidden rounded-[1.1rem] bg-[linear-gradient(155deg,#ff8350_0%,#ff5a1f_42%,#c93f0c_100%)] text-tinta shadow-[0_28px_50px_-8px_rgb(0_0_0/0.65)]">
      {/* Holografia: um arco-íris discreto que corta o cartão na diagonal. */}
      <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_20%,rgb(255_226_140/0.6)_34%,rgb(140_235_205/0.5)_44%,rgb(205_150_255/0.45)_54%,transparent_68%)] mix-blend-soft-light" />
      <Guilloche
        className="-right-[70%] -bottom-[55%] w-[170%] text-tinta/15"
        radiusX={120}
        radiusY={46}
        loops={28}
        strokeWidth={1}
      />
      <span className="absolute top-2.5 left-1/2 h-1.5 w-8 -translate-x-1/2 rounded-full bg-[#0b1714]" />

      <div className="relative flex h-full flex-col justify-between p-3 pt-6 md:p-[1.3cqw] md:pt-[2.6cqw]">
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-[0.5rem] font-semibold tracking-[0.25em] md:text-[0.9cqw]">
            MEMBRO
          </span>
          <span className="font-display text-[1.2rem] leading-[0.9] font-extrabold tracking-apertado md:text-[2.75cqw]">
            Clube
            <br />
            Rolezeiro
          </span>
        </div>

        <svg
          viewBox="0 0 40 40"
          className="size-9 self-end text-tinta md:size-[5cqw]"
          aria-hidden="true"
        >
          <circle
            cx="20"
            cy="20"
            r="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="2 2.2"
          />
          <circle cx="20" cy="20" r="13" fill="currentColor" />
          <path
            d="M20 11l2.4 6.3 6.6.3-5.2 4.2 1.8 6.4-5.6-3.7-5.6 3.7 1.8-6.4-5.2-4.2 6.6-.3z"
            className="fill-holofote"
          />
        </svg>

        <div className="flex items-end justify-between border-t border-dashed border-tinta/35 pt-2">
          <span className="flex flex-col font-mono text-[0.5rem] leading-tight md:text-[0.9cqw]">
            <span className="opacity-70">Nº DE MEMBRO</span>
            <span className="font-semibold tracking-wider">000 001</span>
          </span>
          <span className="h-4 w-10 bg-[repeating-linear-gradient(90deg,currentColor_0_1.5px,transparent_1.5px_3px,currentColor_3px_4px,transparent_4px_6.5px)] md:h-[2.2cqw] md:w-[5cqw]" />
        </div>
      </div>
    </div>
  );
}

function PresaleTicket({ className = '' }: { className?: string }) {
  return (
    <div
      className={`hero-ingresso flex aspect-[5/3] overflow-hidden rounded-xl bg-papel text-tinta shadow-[0_20px_40px_-6px_rgb(0_0_0/0.6)] [--corte-x:72%] [--corte-y:72%] [--raio-corte:8px] ${className}`}
      aria-hidden="true"
    >
      <div className="flex flex-1 flex-col justify-between bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(31_61_54/0.06)_6px_7px)] p-2 md:p-[1.1cqw]">
        <span className="font-mono text-[0.4375rem] font-semibold tracking-[0.2em] text-cortina md:text-[0.8cqw]">
          PRÉ-VENDA
        </span>
        <span className="font-display text-sm leading-none font-extrabold tracking-apertado md:text-[1.8cqw]">
          Lote
          <br />
          membros
        </span>
      </div>
      <div className="flex w-[28%] items-center justify-center border-l-2 border-dashed border-tinta/25 bg-cortina">
        <span className="font-mono text-[0.4375rem] font-semibold tracking-[0.2em] text-papel [writing-mode:vertical-rl] md:text-[0.8cqw]">
          ACESSO
        </span>
      </div>
    </div>
  );
}

// Fila virtual em miniatura: o membro (em laranja) passa à frente.
function QueueChip({ className = '' }: { className?: string }) {
  return (
    <div
      className={`flex items-center gap-2 rounded-full bg-papel py-1.5 pr-3 pl-1.5 text-tinta shadow-[0_14px_28px_-6px_rgb(0_0_0/0.55)] md:gap-[1cqw] md:py-[0.7cqw] md:pr-[1.4cqw] md:pl-[0.7cqw] ${className}`}
      aria-hidden="true"
    >
      <span className="flex -space-x-1.5">
        <span className="grid size-5 place-items-center rounded-full bg-holofote ring-2 ring-papel md:size-[2.5cqw]">
          <svg viewBox="0 0 16 16" className="size-2.5 md:size-[1.3cqw]">
            <path d="M8 0l2.1 5.9L16 8l-5.9 2.1L8 16l-2.1-5.9L0 8l5.9-2.1z" fill="currentColor" />
          </svg>
        </span>
        {[0.55, 0.4, 0.28, 0.18].map((opacity) => (
          <span
            key={opacity}
            className="size-5 rounded-full bg-cortina ring-2 ring-papel md:size-[2.5cqw]"
            style={{ opacity }}
          />
        ))}
      </span>
      <span className="flex flex-col leading-tight">
        <span className="font-mono text-[0.5rem] text-cortina md:text-[0.9cqw]">FILA VIRTUAL</span>
        <span className="text-[0.6875rem] font-bold md:text-[1.27cqw]">Você é o 1º</span>
      </span>
    </div>
  );
}

// Selo redondo "em breve", com o texto correndo pela borda.
function Stamp({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`pointer-events-none ${className}`} aria-hidden="true">
      <defs>
        <path id="selo-clube" d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0" />
      </defs>
      <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle
        cx="50"
        cy="50"
        r="29"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="1.5 2.5"
      />
      <text
        fill="currentColor"
        className="font-mono"
        fontSize="9.5"
        fontWeight="600"
        letterSpacing="2.6"
      >
        <textPath href="#selo-clube">EM BREVE · CLUBE ROLEZEIRO · </textPath>
      </text>
      <path d="M50 37l3.4 9.6 9.6 3.4-9.6 3.4L50 63l-3.4-9.6L37 50l9.6-3.4z" fill="currentColor" />
    </svg>
  );
}

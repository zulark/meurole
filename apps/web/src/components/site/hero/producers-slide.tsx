import Link from 'next/link';
import { SlideCopy, SlideKicker, SlideStub, SlideTitle } from './slide-copy';
import { Grain, Halftone, QrPattern } from './textures';

const lots = [
  { name: '1º lote', price: 'R$ 60', status: 'Esgotado' },
  { name: '2º lote', price: 'R$ 80', status: 'À venda' },
  { name: '3º lote', price: 'R$ 100', status: 'Em breve' },
];

// Anúncio para produtoras: o celular da portaria liberando a entrada e a escada de lotes ao lado.
export function ProducersSlide() {
  return (
    <>
      <div className="absolute inset-0 bg-[linear-gradient(150deg,#ff8047_0%,#ff5a1f_45%,#d9450f_100%)]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(-45deg,rgb(20_20_22/0.07)_0_2px,transparent_2px_16px)] [mask-image:linear-gradient(180deg,#000,transparent_75%)] md:[mask-image:linear-gradient(270deg,#000_10%,transparent_70%)]" />
      <span
        className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 font-display text-[9rem] leading-none font-extrabold tracking-apertado whitespace-nowrap text-transparent [-webkit-text-stroke:1.5px_rgb(20_20_22/0.16)] md:top-auto md:right-[-2cqw] md:-bottom-[3.6cqw] md:left-auto md:translate-x-0 md:text-[20cqw]"
        aria-hidden="true"
      >
        PORTARIA
      </span>
      <Halftone
        className="bottom-0 left-0 h-3/4 w-full text-tinta/25 md:h-full md:w-3/5"
        originX={0}
        originY={1}
        reach={0.6}
      />
      <Halftone
        className="top-0 right-0 h-1/2 w-1/2 text-[#ffd2b8]/50"
        originX={1}
        originY={0}
        reach={0.5}
        maxRadius={2.8}
      />

      {/* Escada de lotes subindo de preço e o celular da portaria. */}
      <div className="absolute top-5 left-1/2 flex w-[19rem] -translate-x-1/2 items-end justify-center gap-3 md:top-1/2 md:left-[76%] md:w-auto md:-translate-y-1/2 md:gap-[2cqw]">
        <div className="hero-escada flex flex-col-reverse gap-1.5 pb-6 md:gap-[0.9cqw] md:pb-[3.6cqw]">
          {lots.map((lot, index) => (
            <LotTicket key={lot.name} {...lot} step={index} />
          ))}
        </div>
        <Phone />
      </div>

      <Grain className="z-[25] opacity-25" />

      <SlideCopy
        className="text-tinta"
        stub={
          <SlideStub lineClassName="border-tinta/30">
            <Link
              href="/entrar/empresa"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-tinta px-4 py-2.5 text-sm font-bold whitespace-nowrap text-papel transition-colors hover:bg-cortina"
            >
              Vender ingressos
            </Link>
            <span className="font-mono text-xs font-semibold text-tinta/75">
              Painel da produtora
            </span>
          </SlideStub>
        }
      >
        <div
          className="absolute inset-x-0 -top-16 bottom-0 -z-10 bg-[linear-gradient(0deg,rgb(232_76_18/0.96)_0%,rgb(240_80_22/0.9)_calc(100%-4rem),rgb(240_80_22/0)_100%)] md:hidden"
          aria-hidden="true"
        />
        <SlideKicker>
          <span className="rounded-md bg-tinta px-2 py-0.5 text-papel">Para produtoras</span>
        </SlideKicker>
        <SlideTitle className="max-w-[34rem] text-[1.75rem] md:max-w-[44cqw] md:text-[clamp(1.75rem,4cqw,4rem)]">
          Venda ingressos com fila virtual, lotes e portaria pelo celular.
        </SlideTitle>
        <p className="hero-entra hidden max-w-md font-medium text-tinta/80 [--ordem:2] lg:block xl:text-lg">
          Cadastre a produtora, publique o evento e acompanhe vendas e entradas num painel só.
        </p>
      </SlideCopy>
    </>
  );
}

function LotTicket({
  name,
  price,
  status,
  step,
}: {
  name: string;
  price: string;
  status: string;
  step: number;
}) {
  const soldOut = status === 'Esgotado';
  const onSale = status === 'À venda';
  return (
    <div
      className={`hero-ingresso flex w-[7.5rem] overflow-hidden rounded-lg shadow-[0_12px_24px_-6px_rgb(20_20_22/0.45)] [--corte-x:70%] [--corte-y:70%] [--raio-corte:6px] md:w-[14.5cqw] md:rounded-xl ${
        onSale ? 'bg-tinta text-papel' : 'bg-papel text-tinta'
      }`}
      style={{ marginLeft: `${step * 0.9}rem`, rotate: `${-4 + step * 2}deg` }}
      aria-hidden="true"
    >
      <div className="flex flex-1 flex-col gap-0.5 p-2 md:p-[1.1cqw]">
        <span className="font-mono text-[0.5rem] font-semibold tracking-[0.15em] uppercase opacity-70 md:text-[0.9cqw]">
          {name}
        </span>
        <span
          className={`font-display text-base leading-none font-extrabold tracking-apertado md:text-[2.2cqw] ${soldOut ? 'line-through decoration-holofote decoration-2' : ''}`}
        >
          {price}
        </span>
      </div>
      <div
        className={`flex w-[30%] items-center justify-center border-l-2 border-dashed ${
          onSale ? 'border-papel/25 bg-holofote text-tinta' : 'border-tinta/20'
        }`}
      >
        <span className="font-mono text-[0.4375rem] font-semibold tracking-wider uppercase [writing-mode:vertical-rl] md:text-[0.8cqw]">
          {status}
        </span>
      </div>
    </div>
  );
}

function Phone() {
  return (
    <div className="hero-balanca relative w-[7.5rem] shrink-0 rotate-[5deg] rounded-[1.6rem] bg-tinta p-1.5 shadow-[0_30px_50px_-10px_rgb(20_20_22/0.6),inset_0_0_0_1px_rgb(255_255_255/0.12)] md:w-[16.5cqw] md:rounded-[3cqw] md:p-[0.9cqw]">
      <div className="relative flex aspect-[9/17] flex-col overflow-hidden rounded-[1.2rem] bg-[#101012] text-papel md:rounded-[2.3cqw]">
        <span className="absolute top-1.5 left-1/2 h-2.5 w-10 -translate-x-1/2 rounded-full bg-tinta md:top-[0.9cqw] md:h-[1.4cqw] md:w-[5.5cqw]" />
        <div className="flex items-center justify-between px-2.5 pt-6 font-mono text-[0.4375rem] text-papel/60 md:px-[1.4cqw] md:pt-[3.4cqw] md:text-[0.9cqw]">
          <span>PORTARIA</span>
          <span>PISTA</span>
        </div>

        <div className="relative mx-auto mt-2 aspect-square w-[70%] md:mt-[1.4cqw]">
          <QrPattern seed={7} className="absolute inset-[14%] text-papel/90" />
          {(
            [
              'top-0 left-0 border-t-2 border-l-2',
              'top-0 right-0 border-t-2 border-r-2',
              'bottom-0 left-0 border-b-2 border-l-2',
              'right-0 bottom-0 border-r-2 border-b-2',
            ] as const
          ).map((corner) => (
            <span
              key={corner}
              className={`absolute size-[22%] rounded-[3px] border-holofote md:border-[3px] ${corner}`}
            />
          ))}
          <span className="hero-varredura absolute inset-x-[6%] top-1/2 h-0.5 rounded-full bg-holofote shadow-[0_0_12px_2px_rgb(255_90_31/0.7)]" />
        </div>

        <div className="mx-2 mt-auto mb-2 flex items-center gap-1.5 rounded-lg bg-[#7fd3ae] px-2 py-1.5 text-tinta md:mx-[1cqw] md:mb-[1cqw] md:gap-[0.7cqw] md:rounded-[1cqw] md:px-[1cqw] md:py-[0.9cqw]">
          <svg viewBox="0 0 16 16" className="size-3 shrink-0 md:size-[1.8cqw]" aria-hidden="true">
            <circle cx="8" cy="8" r="8" fill="currentColor" />
            <path d="M4.5 8.2l2.3 2.3 4.7-4.9" fill="none" stroke="#7fd3ae" strokeWidth="1.8" />
          </svg>
          <span className="flex flex-col leading-tight">
            <span className="text-[0.5625rem] font-bold md:text-[1.27cqw]">Entrada liberada</span>
            <span className="font-mono text-[0.4375rem] opacity-70 md:text-[0.9cqw]">
              1.284 de 2.000
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

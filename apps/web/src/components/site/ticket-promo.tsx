import Link from 'next/link';
import { buttonClasses } from '@/components/button-classes';

// QR desenhado (decorativo) para o canhoto do ingresso.
function QrGlyph() {
  const cells = ['1110111', '1010100', '1110101', '0001010', '1101111', '0110101', '1011101'];
  return (
    <svg
      viewBox="0 0 7 7"
      className="size-16 sm:size-24"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {cells.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === '1' ? (
            <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />
          ) : null,
        ),
      )}
    </svg>
  );
}

// Convite para produtoras no formato de ingresso: corpo verde, picote e canhoto laranja.
export function TicketPromo() {
  return (
    <section className="ingresso flex flex-col overflow-hidden rounded-cracha shadow-cordao [--corte-x:calc(100%-13rem)] [--corte-y:calc(100%-7rem)] sm:[--corte-y:calc(100%-10rem)] md:flex-row">
      <div className="flex flex-1 flex-col items-start gap-4 bg-cortina p-6 text-papel sm:p-10">
        <h2 className="max-w-md font-display text-3xl leading-none font-extrabold tracking-apertado sm:text-4xl">
          Produz eventos? Venda por aqui.
        </h2>
        <p className="max-w-md text-papel/75">
          Fila virtual, lotes, pré-venda e controle de entrada pelo celular, num painel só.
        </p>
        <Link href="/entrar/empresa" className={buttonClasses('primary')}>
          Acessar o painel
        </Link>
      </div>
      <div
        className="flex h-28 shrink-0 items-center justify-center gap-4 border-t-2 border-dashed border-tinta/30 bg-holofote text-tinta sm:h-40 md:h-auto md:w-52 md:flex-col md:border-t-0 md:border-l-2"
        aria-hidden="true"
      >
        <QrGlyph />
        <span className="font-mono text-xs font-semibold">ENTRADA</span>
      </div>
    </section>
  );
}

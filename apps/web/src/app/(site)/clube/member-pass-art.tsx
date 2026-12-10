import { Lanyard } from '@/components/site/lanyard';

const barcodeWidths = [
  2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2,
];
const barcodeBars = barcodeWidths.map((width, index) => ({
  width,
  x: barcodeWidths.slice(0, index).reduce((total, previous) => total + previous + 1, 0),
  drawn: index % 2 === 0,
}));
const barcodeLength = barcodeWidths.reduce((total, width) => total + width + 1, 0);

function Barcode({ className }: { className: string }) {
  return (
    <svg
      viewBox={`0 0 ${barcodeLength} 20`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      {barcodeBars
        .filter((bar) => bar.drawn)
        .map((bar) => (
          <rect key={bar.x} x={bar.x} y="0" width={bar.width} height="20" fill="currentColor" />
        ))}
    </svg>
  );
}

function Sparkle({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path
        d="M10 0c.8 5.6 3.6 8.4 10 10-6.4 1.6-9.2 4.4-10 10-.8-5.6-3.6-8.4-10-10 6.4-1.6 9.2-4.4 10-10z"
        fill="currentColor"
      />
    </svg>
  );
}

// Anéis finos de cédula, desenhados atrás do monograma.
function Guilloche({ className }: { className: string }) {
  const rings = Array.from({ length: 9 }, (_, index) => 6 + index * 4.2);
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      {rings.map((radius, index) => (
        <ellipse
          key={radius}
          cx="40"
          cy="40"
          rx={radius}
          ry={radius * 0.82}
          transform={`rotate(${index * 14} 40 40)`}
          stroke="currentColor"
          strokeWidth="0.6"
        />
      ))}
    </svg>
  );
}

const stubHeight = '4.75rem';
const passCutout = {
  mask: `radial-gradient(circle 11px at 0 calc(100% - ${stubHeight}), #0000 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 11px at 100% calc(100% - ${stubHeight}), #0000 98%, #000) right / 51% 100% no-repeat`,
  WebkitMask: `radial-gradient(circle 11px at 0 calc(100% - ${stubHeight}), #0000 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 11px at 100% calc(100% - ${stubHeight}), #0000 98%, #000) right / 51% 100% no-repeat`,
};

function MemberPass() {
  return (
    <div
      className="relative flex w-[13.5rem] flex-col overflow-hidden rounded-[1.1rem] bg-papel text-tinta sm:w-[15.5rem] lg:w-[17.5rem] xl:w-[19rem]"
      style={passCutout}
    >
      <span className="absolute top-2.5 left-1/2 z-[2] h-2 w-10 -translate-x-1/2 rounded-full bg-[#173029]" />
      <div className="relative overflow-hidden bg-holofote px-4 pt-7 pb-3">
        <div
          className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle,#141416_0.9px,transparent_1.3px)] [background-size:7px_7px] [mask-image:linear-gradient(115deg,transparent_35%,#000_100%)]"
          aria-hidden="true"
        />
        <div className="relative flex items-end justify-between gap-2">
          <div className="flex flex-col">
            <span className="font-mono text-[0.6rem] font-semibold tracking-[0.2em]">CLUBE</span>
            <span className="font-display text-[1.9rem] leading-none font-extrabold tracking-apertado lg:text-[2.3rem]">
              Rolezeiro
            </span>
          </div>
          <Sparkle className="mb-1 size-5 shrink-0" />
        </div>
      </div>
      <div className="h-1.5 bg-[linear-gradient(90deg,#ff5a1f,#ffc7ad_22%,#e3ede9_45%,#7fd3ae_62%,#ffb08f_82%,#ff5a1f)]" />
      <div className="flex gap-3 px-4 pt-4 pb-4">
        <div className="relative flex size-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cortina text-papel lg:size-20">
          <Guilloche className="absolute inset-0 size-full text-papel/35" />
          <span className="relative font-display text-4xl leading-none font-extrabold">R</span>
        </div>
        <dl className="flex min-w-0 flex-col gap-1.5 font-mono text-[0.6rem] leading-tight">
          <div>
            <dt className="text-tinta/55">NÍVEL</dt>
            <dd className="text-xs font-semibold">Mais</dd>
          </div>
          <div>
            <dt className="text-tinta/55">Nº DO MEMBRO</dt>
            <dd className="text-xs font-semibold">0427 1209</dd>
          </div>
          <div>
            <dt className="text-tinta/55">VALIDADE</dt>
            <dd className="text-xs font-semibold">12/2027</dd>
          </div>
        </dl>
      </div>
      <div className="mx-4 flex items-center gap-1.5 pb-3 font-mono text-[0.58rem] font-semibold text-cortina">
        <span className="rounded-full border border-cortina/40 px-2 py-0.5">FILA PRIORITÁRIA</span>
        <span className="rounded-full border border-cortina/40 px-2 py-0.5">PRÉ-VENDA</span>
      </div>
      <div
        className="flex items-center justify-between gap-3 border-t-2 border-dashed border-tinta/20 bg-[#efece6] px-4"
        style={{ height: stubHeight }}
      >
        <div className="flex flex-col font-mono text-[0.58rem] leading-tight">
          <span className="text-tinta/55">ACESSO</span>
          <span className="text-xs font-semibold">Membro</span>
        </div>
        <Barcode className="h-8 w-24 text-tinta lg:w-28" />
      </div>
    </div>
  );
}

// Credencial de membro pendurada no cordão, num palco com fachos de luz e retícula.
export function MemberPassArt() {
  return (
    <div
      className="relative isolate h-[30rem] overflow-hidden rounded-cracha bg-[radial-gradient(120%_85%_at_50%_0%,#2f5d51_0%,#1f3d36_42%,#0e1f1b_100%)] sm:h-[31rem] lg:h-full lg:min-h-[36rem]"
      aria-hidden="true"
    >
      <div className="absolute inset-x-0 -top-10 h-[85%] [mask-image:linear-gradient(#000_40%,transparent)]">
        <div className="absolute top-0 left-1/2 h-full w-[34rem] -translate-x-1/2 bg-[linear-gradient(rgb(255_240_233/0.28),transparent_85%)] [clip-path:polygon(46%_0,54%_0,82%_100%,18%_100%)]" />
        <div className="absolute top-0 left-[18%] h-full w-[22rem] -translate-x-1/2 -rotate-[24deg] bg-[linear-gradient(rgb(255_90_31/0.32),transparent_80%)] [clip-path:polygon(45%_0,55%_0,90%_100%,10%_100%)]" />
        <div className="absolute top-0 left-[82%] h-full w-[22rem] -translate-x-1/2 rotate-[24deg] bg-[linear-gradient(rgb(127_211_174/0.24),transparent_80%)] [clip-path:polygon(45%_0,55%_0,90%_100%,10%_100%)]" />
      </div>
      <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(circle,rgb(247_246_243/0.32)_1px,transparent_1.6px)] [background-size:11px_11px] [mask-image:radial-gradient(ellipse_70%_45%_at_50%_100%,#000,transparent)]" />
      <div className="absolute -top-6 -left-6 size-48 opacity-70 [background-image:radial-gradient(circle,rgb(255_90_31/0.55)_1.2px,transparent_1.8px)] [background-size:9px_9px] [mask-image:radial-gradient(circle_at_0_0,#000,transparent_70%)]" />
      <div className="absolute bottom-[-4rem] left-1/2 h-32 w-[80%] -translate-x-1/2 rounded-[100%] bg-holofote/30 blur-3xl" />
      <div className="absolute inset-x-10 bottom-14 h-px bg-[linear-gradient(90deg,transparent,rgb(247_246_243/0.25),transparent)]" />

      <Sparkle className="absolute top-[18%] left-[14%] size-4 text-holofote-claro/80" />
      <Sparkle className="absolute top-[30%] right-[12%] size-3 text-papel/70" />
      <Sparkle className="absolute bottom-[22%] left-[22%] size-2.5 text-[#7fd3ae]" />

      <div className="absolute top-[34%] left-1/2 hidden w-[12.5rem] translate-x-[18%] rotate-[11deg] flex-col gap-3 rounded-[1.1rem] border border-holofote/40 bg-[#141416] p-4 shadow-[0_18px_40px_rgb(0_0_0/0.45)] sm:flex lg:w-[14rem]">
        <Guilloche className="absolute -right-6 -bottom-8 size-36 text-holofote/25" />
        <span className="font-mono text-[0.58rem] font-semibold tracking-[0.2em] text-holofote">
          VERSO
        </span>
        <span className="h-1.5 w-16 rounded-full bg-papel/20" />
        <span className="h-1.5 w-24 rounded-full bg-papel/15" />
        <span className="h-1.5 w-20 rounded-full bg-papel/15" />
        <span className="mt-6 h-6 w-full rounded-md bg-[linear-gradient(90deg,#ff5a1f33,#7fd3ae33)]" />
      </div>

      <div className="absolute bottom-3 left-3 z-10 flex origin-bottom-left scale-[0.85] -rotate-[9deg] sm:bottom-10 sm:left-[10%] sm:scale-100 sm:-rotate-[13deg] items-stretch overflow-hidden rounded-xl bg-holofote text-tinta shadow-[0_14px_30px_rgb(0_0_0/0.4)]">
        <div className="flex flex-col justify-center px-3 py-2.5">
          <span className="font-mono text-[0.55rem] font-semibold tracking-[0.18em]">TAXA</span>
          <span className="font-display text-2xl leading-none font-extrabold">−50%</span>
        </div>
        <div className="flex items-center border-l-2 border-dashed border-tinta/30 px-2">
          <Barcode className="h-8 w-5 rotate-90 text-tinta" />
        </div>
      </div>

      <div className="pendurado-entrada absolute top-0 left-1/2 flex -translate-x-1/2 flex-col items-center">
        <Lanyard className="h-16 sm:h-20 lg:h-28" />
        <div className="-mt-1 drop-shadow-[0_22px_30px_rgb(0_0_0/0.5)]">
          <MemberPass />
        </div>
      </div>
    </div>
  );
}

// Texto dos slides do destaque: no celular fica embaixo, sobre a arte escurecida, e termina num canhoto
// destacável (o picote coincide com os recortes laterais do slide); no desktop é uma coluna à esquerda.
export function SlideCopy({
  children,
  stub,
  className = '',
}: {
  children: React.ReactNode;
  stub: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`absolute inset-x-0 bottom-0 z-40 flex flex-col md:inset-y-0 md:right-auto md:w-[56%] md:justify-center md:pr-4 md:pl-10 lg:w-[54%] lg:pl-14 2xl:pl-16 ${className}`}
    >
      <div className="flex flex-col items-start gap-3 px-5 pb-4 md:gap-4 md:px-0 md:pb-0">
        {children}
      </div>
      {stub}
    </div>
  );
}

export function SlideStub({
  children,
  lineClassName = 'border-papel/25',
}: {
  children: React.ReactNode;
  lineClassName?: string;
}) {
  return (
    <div
      className={`hero-entra mx-5 flex h-[4.5rem] shrink-0 flex-row-reverse items-center justify-between gap-3 border-t-2 border-dashed [--ordem:4] md:mx-0 md:mt-6 md:h-auto md:flex-row md:justify-start md:gap-5 md:border-t-0 ${lineClassName}`}
    >
      {children}
    </div>
  );
}

export function SlideKicker({ children }: { children: React.ReactNode }) {
  return (
    <span className="hero-entra flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs font-semibold [--ordem:0]">
      {children}
    </span>
  );
}

export function SlideTitle({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={`hero-entra font-display leading-[0.95] font-extrabold tracking-apertado text-balance [--ordem:1] ${className}`}
    >
      {children}
    </h2>
  );
}

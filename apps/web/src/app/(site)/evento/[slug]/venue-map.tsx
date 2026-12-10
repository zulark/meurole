// Mapa incorporado do Google pelo endereço (sem chave de API); no tema escuro as cores são invertidas no CSS.
export function VenueMap({
  venueName,
  address,
  className = '',
}: {
  venueName: string;
  address: string;
  className?: string;
}) {
  const query = encodeURIComponent(address);
  return (
    <section
      id="mapa"
      className={`flex scroll-mt-24 flex-col overflow-hidden rounded-cracha border border-linha bg-cracha ${className}`}
      aria-labelledby="como-chegar"
    >
      <iframe
        title={`Mapa: ${venueName}`}
        src={`https://maps.google.com/maps?q=${query}&z=15&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="map-frame aspect-[4/3] w-full border-0 sm:aspect-[16/7] lg:aspect-[21/8]"
      />
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex min-w-0 flex-col">
          <h2 id="como-chegar" className="font-display text-xl font-extrabold tracking-apertado">
            Como chegar a {venueName}
          </h2>
          <span className="text-sm text-nevoa">{address}</span>
        </div>
        <div className="flex w-full gap-2 text-sm font-bold sm:w-auto">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${query}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-grafite px-4 text-camarim hover:bg-grafite-suave sm:flex-none"
          >
            Traçar rota
          </a>
          <a
            href={`https://waze.com/ul?q=${query}&navigate=yes`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-areia px-4 hover:bg-linha sm:flex-none"
          >
            Waze
          </a>
        </div>
      </div>
    </section>
  );
}

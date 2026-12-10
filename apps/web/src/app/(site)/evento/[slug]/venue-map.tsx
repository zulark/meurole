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
      className={`flex flex-col overflow-hidden rounded-cracha border border-linha bg-cracha ${className}`}
      aria-labelledby="como-chegar"
    >
      <iframe
        title={`Mapa: ${venueName}`}
        src={`https://maps.google.com/maps?q=${query}&z=15&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="map-frame aspect-[4/3] w-full border-0 sm:aspect-[21/8]"
      />
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex flex-col">
          <h2 id="como-chegar" className="font-display text-xl font-extrabold tracking-apertado">
            Como chegar a {venueName}
          </h2>
          <span className="text-sm text-nevoa">{address}</span>
        </div>
        <div className="flex gap-2 text-sm font-bold">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${query}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-grafite px-3 py-2 text-camarim hover:bg-grafite-suave"
          >
            Traçar rota
          </a>
          <a
            href={`https://waze.com/ul?q=${query}&navigate=yes`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-areia px-3 py-2 hover:bg-linha"
          >
            Waze
          </a>
        </div>
      </div>
    </section>
  );
}

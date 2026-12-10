import Image from 'next/image';

// Flier do evento (4:5). Sem imagem, um cartaz com o título nas cores da marca.
export function EventCover({
  title,
  coverImageUrl,
  sizes,
  priority = false,
}: {
  title: string;
  coverImageUrl: string | null;
  sizes: string;
  priority?: boolean;
}) {
  if (coverImageUrl)
    return (
      <Image
        src={coverImageUrl}
        alt={`Flier de ${title}`}
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover"
      />
    );
  return (
    <div className="absolute inset-0 flex flex-col justify-end overflow-hidden bg-cortina p-5">
      <div
        className="absolute -top-6 right-8 h-[130%] w-16 -skew-x-12 bg-holofote/40"
        aria-hidden="true"
      />
      <span className="relative line-clamp-4 font-display text-2xl leading-none font-extrabold tracking-apertado text-camarim">
        {title}
      </span>
    </div>
  );
}

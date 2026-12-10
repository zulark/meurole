import Link from 'next/link';

export function SectionHeading({
  title,
  description,
  href,
  linkLabel = 'Ver todos',
}: {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="font-display text-2xl leading-tight font-extrabold tracking-apertado break-words sm:text-3xl">
          {title}
        </h2>
        {description ? <p className="text-sm text-nevoa">{description}</p> : null}
      </div>
      {href ? (
        <Link
          href={href}
          className="-my-3 flex min-h-11 shrink-0 items-center text-sm font-bold text-holofote-escuro hover:underline"
        >
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

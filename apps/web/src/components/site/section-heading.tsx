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
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-extrabold tracking-apertado sm:text-3xl">
          {title}
        </h2>
        {description ? <p className="text-sm text-nevoa">{description}</p> : null}
      </div>
      {href ? (
        <Link
          href={href}
          className="shrink-0 text-sm font-bold text-holofote-escuro hover:underline"
        >
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

// Monograma da produtora: duas iniciais sobre o laranja da marca, com o furo do crachá.
export function OrganizerAvatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  const initials = name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');
  const dimensions = size === 'lg' ? 'size-24 text-4xl' : 'size-14 text-xl';
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-2xl bg-holofote font-display font-extrabold tracking-apertado text-tinta ${dimensions}`}
      aria-hidden="true"
    >
      <span className="absolute top-1.5 h-1 w-5 rounded-full bg-tinta/30" />
      {initials}
    </span>
  );
}

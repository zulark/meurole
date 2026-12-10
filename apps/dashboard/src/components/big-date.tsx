import { formatDayMonth } from '@meurole/brand';

// A data grande da credencial: "17/01" com a barra em laranja.
export function BigDate({ isoDate, className }: { isoDate: string | null; className?: string }) {
  const [day = '--', month = '--'] = isoDate ? formatDayMonth(isoDate).split('/') : [];
  return (
    <span className={`font-display font-extrabold tracking-apertado ${className ?? ''}`}>
      {day}
      <span className="text-holofote">/</span>
      {month}
    </span>
  );
}

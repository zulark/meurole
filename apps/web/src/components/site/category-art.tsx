import type { EventCategory } from '@meurole/contracts';

// Desenhos de traço da marca, um por categoria. Herdam a cor do texto.
const drawings: Record<EventCategory, React.ReactNode> = {
  show: (
    <>
      <rect x="23" y="6" width="18" height="28" rx="9" />
      <path d="M17 26c0 8.3 6.7 15 15 15s15-6.7 15-15M32 41v13M22 56h20" />
      <path d="M23 18h7M23 24h7" />
    </>
  ),
  festa: (
    <>
      <path d="M32 4v10" />
      <circle cx="32" cy="34" r="20" />
      <path d="M12 34h40M32 14v40M17 22c10 5 20 5 30 0M17 46c10-5 20-5 30 0M24 16c-4 12-4 24 0 36M40 16c4 12 4 24 0 36" />
    </>
  ),
  festival: (
    <>
      <path d="M4 14c18 9 38 9 56 0" />
      <path d="M12 18l4 12 5-10M26 21l4 12 4-12M38 21l4 12 4-12M48 19l3 11 5-13" />
      <path d="M10 58l22-24 22 24zM32 34v24M26 58l6-10 6 10" />
    </>
  ),
  teatro: (
    <>
      <path d="M4 6h56M4 6v52M60 6v52M4 58h56" />
      <path d="M4 6c4 18 10 30 20 36-6 4-12 10-20 16M60 6c-4 18-10 30-20 36 6 4 12 10 20 16" />
      <path d="M24 42c4 2 12 2 16 0" />
    </>
  ),
  stand_up: (
    <>
      <circle cx="32" cy="32" r="24" />
      <path d="M20 26c2-3 6-3 8 0M36 26c2-3 6-3 8 0M20 36h24c0 7-5 12-12 12s-12-5-12-12z" />
    </>
  ),
  esporte: (
    <>
      <circle cx="32" cy="32" r="24" />
      <path d="M32 20l11 8-4 13H25l-4-13z" />
      <path d="M32 8v12M43 28l12-4M39 41l8 10M25 41l-8 10M21 28L9 24" />
    </>
  ),
  gastronomia: (
    <>
      <path d="M6 34h52c0 13-11 22-26 22S6 47 6 34z" />
      <path d="M22 26c-3-4 3-6 0-10s3-6 0-10M32 26c-3-4 3-6 0-10s3-6 0-10M42 26c-3-4 3-6 0-10s3-6 0-10" />
    </>
  ),
  infantil: (
    <>
      <ellipse cx="32" cy="24" rx="15" ry="18" />
      <path d="M29 42h6l-3 4zM32 46c-4 4 4 8 0 12" />
      <path d="M24 16c2-3 5-5 8-5" />
    </>
  ),
  congresso: (
    <>
      <path d="M26 4l6 14 6-14" />
      <rect x="14" y="18" width="36" height="42" rx="6" />
      <path d="M27 24h10M22 38h20M22 46h14" />
    </>
  ),
  outros: (
    <>
      <path d="M32 6c2 14 8 20 22 22-14 2-20 8-22 22-2-14-8-20-22-22 14-2 20-8 22-22z" />
      <path d="M52 46c.8 5 3 7 8 8-5 1-7.2 3-8 8-.8-5-3-7-8-8 5-1 7.2-3 8-8z" />
    </>
  ),
};

export function CategoryArt({
  category,
  className = '',
}: {
  category: EventCategory;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {drawings[category]}
    </svg>
  );
}

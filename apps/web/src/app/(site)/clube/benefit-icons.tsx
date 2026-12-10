// Ícones de traço das vantagens do clube. Herdam a cor do texto.
function IconFrame({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const drawings = {
  queue: (
    <>
      <path d="M3 7.5h12M15.5 4.5l3 3-3 3" />
      <path d="M3 16.5h18" strokeDasharray="1 3" />
      <circle cx="5.5" cy="7.5" r="1.4" fill="currentColor" />
      <circle cx="10" cy="7.5" r="1.4" fill="currentColor" />
      <circle cx="5.5" cy="16.5" r="1.4" />
      <circle cx="10" cy="16.5" r="1.4" />
      <circle cx="14.5" cy="16.5" r="1.4" />
    </>
  ),
  presale: (
    <>
      <path d="M4 6.5h16v3.25a2.25 2.25 0 0 0 0 4.5v3.25H4v-3.25a2.25 2.25 0 0 0 0-4.5z" />
      <path d="M12 8.6l1.05 2.13 2.35.34-1.7 1.66.4 2.34L12 13.96l-2.1 1.1.4-2.33-1.7-1.66 2.35-.34z" />
    </>
  ),
  discount: (
    <>
      <path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-6.6 6.6a1.5 1.5 0 0 1-2.1 0z" />
      <path d="M9.5 15.5l5-5" />
      <circle cx="10" cy="10.5" r="0.9" />
      <circle cx="14" cy="15" r="0.9" />
    </>
  ),
  refund: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M5 3.5v3.7h3.7" />
      <path d="M14 9.6c-.4-.7-1.1-1.1-2-1.1-1.2 0-2 .7-2 1.6 0 2.1 4 1.2 4 3.6 0 .9-.9 1.7-2.1 1.7-.9 0-1.7-.4-2.1-1.1M12 7.3v1.2M12 15.4v1.3" />
    </>
  ),
  transfer: (
    <>
      <path d="M4 8.5h14.5M15.5 5.5l3 3-3 3" />
      <path d="M20 15.5H5.5M8.5 12.5l-3 3 3 3" />
    </>
  ),
  birthday: (
    <>
      <path d="M3.5 20.5h17" />
      <path d="M5 20.5v-7.5a1.5 1.5 0 0 1 1.5-1.5h11a1.5 1.5 0 0 1 1.5 1.5v7.5" />
      <path d="M5 15.5c1.2.9 2.3.9 3.5 0s2.3-.9 3.5 0 2.3.9 3.5 0 2.3-.9 3.5 0" />
      <path d="M9 11.5v-3M15 11.5v-3" />
      <path d="M9 6.2c-.7-.6-.5-1.6 0-2.4.5.8.7 1.8 0 2.4zM15 6.2c-.7-.6-.5-1.6 0-2.4.5.8.7 1.8 0 2.4z" />
    </>
  ),
  announcement: (
    <>
      <path d="M6 16.5v-5.5a6 6 0 1 1 12 0v5.5l1.5 2h-15z" />
      <path d="M10 21h4" />
      <path d="M19.5 4.5l1.5-1.5M21 9h1.5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7 2.8v5.4c0 4.6-3 8.3-7 9.8-4-1.5-7-5.2-7-9.8V5.8z" />
      <path d="M9 12.2l2.1 2.1L15.2 10" />
    </>
  ),
  check: <path d="M5 12.5l4.2 4.2L19 7" />,
  chevron: <path d="M6 9l6 6 6-6" />,
} as const;

export type IconName = keyof typeof drawings;

export function ClubIcon({ name, className = 'size-6' }: { name: IconName; className?: string }) {
  return <IconFrame className={className}>{drawings[name]}</IconFrame>;
}

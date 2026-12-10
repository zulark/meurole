// Cordão de crachá com o clipe: desce do topo e segura o flier logo abaixo.
export function Lanyard({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col items-center ${className}`} aria-hidden="true">
      <div className="cordao h-full min-h-8 w-7" />
      <svg viewBox="0 0 28 22" className="-mt-px h-[22px] w-7 shrink-0 text-nevoa">
        <rect x="4" y="0" width="20" height="9" rx="2" fill="currentColor" />
        <path d="M14 9v4" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="14" cy="17" r="4" fill="none" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

// Furo do crachá no topo do flier, na cor do fundo em que ele está.
export function BadgeSlot({ className = 'bg-camarim' }: { className?: string }) {
  return (
    <span
      className={`absolute top-2.5 left-1/2 z-[1] h-2 w-9 -translate-x-1/2 rounded-full ${className}`}
      aria-hidden="true"
    />
  );
}

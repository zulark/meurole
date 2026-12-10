// Link para o perfil da produtora no Instagram, com o ícone de câmera em traço.
export function InstagramLink({
  handle,
  className = '',
  showHandle = true,
}: {
  handle: string;
  className?: string;
  showHandle?: boolean;
}) {
  return (
    <a
      href={`https://www.instagram.com/${encodeURIComponent(handle)}/`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Instagram de @${handle}`}
      className={`inline-flex items-center gap-1.5 font-semibold hover:underline ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="size-5 shrink-0"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
      </svg>
      {showHandle ? <span>@{handle}</span> : null}
    </a>
  );
}

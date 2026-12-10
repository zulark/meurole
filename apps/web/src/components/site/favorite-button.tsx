'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useOptimistic, useTransition } from 'react';
import { setFavorite } from '@/app/(site)/favoritos/actions';

export function FavoriteButton({
  eventId,
  saved,
  signedIn,
  variant = 'overlay',
}: {
  eventId: string;
  saved: boolean;
  signedIn: boolean;
  variant?: 'overlay' | 'inline';
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [optimisticSaved, setOptimisticSaved] = useOptimistic(saved);

  function toggle() {
    if (!signedIn) {
      router.push(`/entrar?next=${encodeURIComponent(pathname)}`);
      return;
    }
    startTransition(async () => {
      setOptimisticSaved(!optimisticSaved);
      await setFavorite(eventId, !optimisticSaved);
    });
  }

  const label = optimisticSaved ? 'Remover dos favoritos' : 'Salvar nos favoritos';
  const base =
    variant === 'overlay'
      ? 'size-11 rounded-full bg-cracha/90 shadow-sm backdrop-blur hover:bg-cracha'
      : 'h-11 gap-2 rounded-xl bg-areia px-4 text-sm font-bold hover:bg-linha';

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={isPending}
      aria-pressed={optimisticSaved}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center transition-colors ${base}`}
    >
      <svg
        viewBox="0 0 24 24"
        className={`size-5 ${optimisticSaved ? 'fill-holofote stroke-holofote' : 'fill-none stroke-grafite'}`}
        strokeWidth={2}
        aria-hidden="true"
      >
        <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" />
      </svg>
      {variant === 'inline' ? <span>{optimisticSaved ? 'Salvo' : 'Salvar'}</span> : null}
    </button>
  );
}

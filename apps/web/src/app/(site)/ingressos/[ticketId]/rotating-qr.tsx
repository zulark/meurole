'use client';

import { useEffect, useState } from 'react';
import { useQrDataUrl } from '@/lib/hooks/use-qr-data-url';
import { useSecondsUntil } from '@/lib/hooks/use-seconds-until';
import { currentTicketCode } from './actions';

// Busca um código novo quando o atual vence (a cada 30 s) e quando a aba volta a ficar visível.
export function RotatingQr({ ticketId }: { ticketId: string }) {
  const [code, setCode] = useState<{ code: string; validUntil: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const qr = useQrDataUrl(code?.code ?? null, 360);
  const secondsLeft = useSecondsUntil(code?.validUntil ?? null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    async function load() {
      const result = await currentTicketCode(ticketId);
      if (!active) return;
      if ('error' in result) {
        setError(result.error);
        return;
      }
      setError(null);
      setCode(result);
      const delay = Math.max(1_000, new Date(result.validUntil).getTime() - Date.now() + 250);
      timer = setTimeout(load, delay);
    }
    function onVisible() {
      if (document.visibilityState === 'visible') {
        clearTimeout(timer);
        void load();
      }
    }
    void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ticketId]);

  if (error) return <p className="p-6 text-center text-sm text-alerta">{error}</p>;
  return (
    <div className="flex flex-col items-center gap-3">
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={qr}
          alt="QR code do ingresso"
          className="aspect-square w-full max-w-72 rounded-xl"
        />
      ) : (
        <div className="aspect-square w-full max-w-72 animate-pulse rounded-xl bg-areia" />
      )}
      <div
        className="h-1.5 w-full max-w-72 overflow-hidden rounded-full bg-areia"
        aria-hidden="true"
      >
        <div
          className="h-full bg-holofote transition-[width] duration-1000 ease-linear"
          style={{ width: `${((secondsLeft ?? 0) / 30) * 100}%` }}
        />
      </div>
      <p className="text-center text-xs text-nevoa">
        O código muda a cada 30 segundos. Mostre esta tela na entrada; print não vale.
      </p>
    </div>
  );
}

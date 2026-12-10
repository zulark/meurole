'use client';

import { useEffect, useState } from 'react';

// Segundos até a data informada, atualizados a cada segundo; null quando não há data.
export function useSecondsUntil(isoDate: string | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isoDate) return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [isoDate]);
  if (!isoDate) return null;
  return Math.max(0, Math.floor((new Date(isoDate).getTime() - now) / 1_000));
}

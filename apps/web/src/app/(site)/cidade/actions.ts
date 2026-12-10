'use server';

import { cookies } from 'next/headers';
import { refresh } from 'next/cache';
import { ALL_LOCATIONS, CITY_COOKIE } from '@/lib/city';

const STATE_PATTERN = /^[A-Z]{2}$/;

// Estado vazio = todos; cidade vazia = o estado inteiro.
export async function chooseLocation(state: string, city: string) {
  if (state && !STATE_PATTERN.test(state)) return;
  if (city.length > 100 || city.includes('|')) return;
  const value = state ? `${city}|${state}` : ALL_LOCATIONS;
  (await cookies()).set(CITY_COOKIE, value, {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    path: '/',
  });
  refresh();
}

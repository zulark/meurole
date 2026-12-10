'use server';

import { refresh } from 'next/cache';
import { getApi } from '@/lib/api';

export async function setFavorite(eventId: string, saved: boolean): Promise<boolean> {
  const api = await getApi();
  const path = { params: { path: { eventId } } };
  const { error } = saved
    ? await api.PUT('/v1/me/favorites/{eventId}', path)
    : await api.DELETE('/v1/me/favorites/{eventId}', path);
  if (!error) refresh();
  return !error;
}

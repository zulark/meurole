import 'server-only';
import type { CatalogCityDto } from '@meurole/contracts';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { getPublicApi, request } from '@/lib/api';

export const CITY_COOKIE = 'meurole_cidade';
export const ALL_LOCATIONS = '*';

// Cidade, estado inteiro (city null) ou o país todo (os dois null).
export interface SelectedLocation {
  city: string | null;
  state: string | null;
}

export const getCatalogCities = cache(async (): Promise<CatalogCityDto[]> => {
  const publicApi = await getPublicApi();
  return request(publicApi.GET('/v1/catalog/cities'));
});

// Escolha salva no cookie ("Cidade|UF", "|UF" ou "*"); sem escolha, a cidade com mais eventos.
export const resolveLocation = cache(async (): Promise<SelectedLocation> => {
  const saved = (await cookies()).get(CITY_COOKIE)?.value;
  if (saved === ALL_LOCATIONS) return { city: null, state: null };
  if (saved) {
    const [city, state] = saved.split('|');
    if (state) return { city: city || null, state };
  }
  const [first] = await getCatalogCities();
  return first ? { city: first.city, state: first.state } : { city: null, state: null };
});

export function locationQuery(location: SelectedLocation): { city?: string; state?: string } {
  return {
    ...(location.city ? { city: location.city } : {}),
    ...(location.state ? { state: location.state } : {}),
  };
}

export function locationLabel(location: SelectedLocation): string {
  if (location.city) return location.city;
  if (location.state) return `todo o ${location.state}`;
  return 'todo o Brasil';
}

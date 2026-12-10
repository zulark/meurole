export interface EventsFilter {
  categoria?: string | null;
  data?: string | null;
  busca?: string | null;
  pagina?: number | null;
}

export function eventsHref(filter: EventsFilter): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter))
    if (value !== null && value !== undefined && value !== '') params.set(key, String(value));
  const query = params.toString();
  return query ? `/eventos?${query}` : '/eventos';
}

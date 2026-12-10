'use client';

import type { CatalogCityDto } from '@meurole/contracts';
import { useTransition } from 'react';
import { chooseLocation } from '@/app/(site)/cidade/actions';

const selectClasses =
  'h-10 cursor-pointer rounded-xl border border-linha bg-cracha pr-8 pl-3 text-sm font-semibold outline-none focus:border-grafite disabled:opacity-60';

// Estado e cidade no cabeçalho: a escolha vale para a home, a lista de eventos e as sugestões.
export function LocationPicker({
  cities,
  selectedState,
  selectedCity,
}: {
  cities: CatalogCityDto[];
  selectedState: string | null;
  selectedCity: string | null;
}) {
  const [isPending, startTransition] = useTransition();
  const states = [...new Set(cities.map((city) => city.state))].sort();
  const citiesInState = cities
    .filter((city) => city.state === selectedState)
    .sort((first, second) => first.city.localeCompare(second.city, 'pt-BR'));

  return (
    <div className="flex items-center gap-2" aria-busy={isPending}>
      <label>
        <span className="sr-only">Estado</span>
        <select
          value={selectedState ?? ''}
          disabled={isPending}
          onChange={(event) => startTransition(() => chooseLocation(event.target.value, ''))}
          className={selectClasses}
        >
          <option value="">Todos os estados</option>
          {states.map((state) => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </select>
      </label>
      {selectedState ? (
        <label>
          <span className="sr-only">Cidade</span>
          <select
            value={selectedCity ?? ''}
            disabled={isPending}
            onChange={(event) =>
              startTransition(() => chooseLocation(selectedState, event.target.value))
            }
            className={`${selectClasses} max-w-44`}
          >
            <option value="">Todas as cidades</option>
            {citiesInState.map((city) => (
              <option key={city.city} value={city.city}>
                {city.city} ({city.eventCount})
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}

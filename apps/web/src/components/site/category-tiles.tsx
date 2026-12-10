import { eventCategoryLabels } from '@meurole/brand';
import { eventCategories } from '@meurole/contracts';
import Link from 'next/link';
import { eventsHref } from '@/lib/events-href';
import { CategoryArt } from './category-art';

// Alterna laranja, verde e neutro para o bloco não virar uma grade de cartões iguais.
const surfaces = [
  'bg-holofote text-tinta',
  'bg-cortina text-papel',
  'border border-linha bg-cracha text-grafite',
  'border border-linha bg-cracha text-grafite',
  'bg-cortina text-papel',
];

export function CategoryTiles() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {eventCategories.map((category, position) => (
        <li key={category}>
          <Link
            href={eventsHref({ categoria: category })}
            className={`group relative flex aspect-[5/4] flex-col justify-end overflow-hidden rounded-cracha p-4 ${
              surfaces[position % surfaces.length]
            }`}
          >
            <CategoryArt
              category={category}
              className="absolute top-4 right-4 size-16 transition-transform duration-300 ease-out group-hover:-rotate-6 group-hover:scale-110 sm:size-20"
            />
            <span className="relative font-display text-xl leading-none font-extrabold tracking-apertado">
              {eventCategoryLabels[category]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

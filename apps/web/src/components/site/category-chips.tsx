import { eventCategoryLabels } from '@meurole/brand';
import { eventCategories } from '@meurole/contracts';
import Link from 'next/link';

export function CategoryChips({
  selected,
  hrefFor,
}: {
  selected: string | null;
  hrefFor: (category: string | null) => string;
}) {
  const chip = (isSelected: boolean) =>
    `shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
      isSelected
        ? 'border-grafite bg-grafite text-camarim'
        : 'border-linha bg-cracha hover:border-grafite'
    }`;
  return (
    <nav aria-label="Categorias" className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      <ul className="flex gap-2 pb-1">
        <li>
          <Link href={hrefFor(null)} className={chip(selected === null)}>
            Tudo
          </Link>
        </li>
        {eventCategories.map((category) => (
          <li key={category}>
            <Link
              href={hrefFor(category)}
              aria-current={selected === category ? 'page' : undefined}
              className={chip(selected === category)}
            >
              {eventCategoryLabels[category]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

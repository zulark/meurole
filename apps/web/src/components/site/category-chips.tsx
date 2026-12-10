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
    `flex h-11 shrink-0 snap-start items-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors sm:h-10 ${
      isSelected
        ? 'border-grafite bg-grafite text-camarim'
        : 'border-linha bg-cracha hover:border-grafite'
    }`;
  return (
    <nav
      aria-label="Categorias"
      className="-mx-4 snap-x scroll-px-4 overflow-x-auto overscroll-x-contain px-4 py-1 sm:-mx-6 sm:scroll-px-6 sm:px-6"
    >
      <ul className="flex w-max gap-2 pb-1">
        <li>
          <Link
            href={hrefFor(null)}
            aria-current={selected === null ? 'page' : undefined}
            className={chip(selected === null)}
          >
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

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const areaLabels = { eventos: 'Eventos', reembolsos: 'Reembolsos', portaria: 'Portaria' };

export function NavigationLinks({
  organizationId,
  areas,
}: {
  organizationId: string;
  areas: (keyof typeof areaLabels)[];
}) {
  const pathname = usePathname();
  const links = areas.map((area) => ({
    href: `/o/${organizationId}/${area}`,
    label: areaLabels[area],
  }));

  return (
    <nav aria-label="Painel" className="flex gap-1 sm:flex-col">
      {links.map((link) => {
        const isActive = pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              isActive ? 'bg-grafite text-camarim' : 'text-nevoa hover:bg-areia hover:text-grafite'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

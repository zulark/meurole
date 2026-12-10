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
    <nav
      aria-label="Painel"
      className="flex gap-1 rounded-xl bg-areia p-1 sm:flex-col sm:bg-transparent sm:p-0"
    >
      {links.map((link) => {
        const isActive = pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors sm:min-h-10 sm:flex-none sm:justify-start ${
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

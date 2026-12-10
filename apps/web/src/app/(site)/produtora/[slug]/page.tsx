import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { CatalogSkeleton } from '@/components/site/catalog-skeleton';
import { EventGrid } from '@/components/site/event-card';
import { InstagramLink } from '@/components/site/instagram-link';
import { OrganizerAvatar } from '@/components/site/organizer-avatar';
import { getPublicApi, requestOrNull } from '@/lib/api';
import { getFavoriteIds } from '@/lib/favorites';
import { getSessionUser } from '@/lib/session';

const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

async function loadOrganizer(slug: string) {
  if (!SLUG_PATTERN.test(slug)) return null;
  const api = await getPublicApi();
  return requestOrNull(api.GET('/v1/catalog/organizers/{slug}', { params: { path: { slug } } }));
}

export async function generateMetadata({
  params,
}: PageProps<'/produtora/[slug]'>): Promise<Metadata> {
  const organizer = await loadOrganizer((await params).slug);
  return { title: organizer ? organizer.name : 'Produtora não encontrada' };
}

export default function OrganizerPage({ params }: PageProps<'/produtora/[slug]'>) {
  return (
    <main className="largura-site flex flex-col gap-8 px-4 py-6 sm:gap-10 sm:px-6 sm:py-10">
      <Suspense fallback={<CatalogSkeleton />}>
        <OrganizerProfile params={params} />
      </Suspense>
    </main>
  );
}

async function OrganizerProfile({ params }: Pick<PageProps<'/produtora/[slug]'>, 'params'>) {
  const organizer = await loadOrganizer((await params).slug);
  if (!organizer) notFound();
  const [favoriteIds, user] = await Promise.all([getFavoriteIds(), getSessionUser()]);
  return (
    <>
      <header className="relative flex flex-wrap items-center gap-5 overflow-hidden rounded-cracha bg-cortina p-6 text-papel sm:gap-6 sm:p-8">
        <div
          className="pointer-events-none absolute -top-20 -right-16 size-72 rounded-full border-[28px] border-holofote/25"
          aria-hidden="true"
        />
        <OrganizerAvatar name={organizer.name} size="lg" />
        <div className="relative flex min-w-0 flex-col gap-1">
          <span className="font-mono text-xs tracking-widest text-papel/70 uppercase">
            Produtora
          </span>
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-apertado text-balance break-words sm:text-titulo">
            {organizer.name}
          </h1>
          <span className="text-papel/75">
            {organizer.upcomingEventCount} evento{organizer.upcomingEventCount === 1 ? '' : 's'} à
            venda
          </span>
          {organizer.instagramHandle ? (
            <InstagramLink
              handle={organizer.instagramHandle}
              className="min-h-11 self-start text-papel [&>span]:break-all"
            />
          ) : null}
        </div>
      </header>
      {organizer.events.length > 0 ? (
        <EventGrid events={organizer.events} favoriteIds={favoriteIds} signedIn={Boolean(user)} />
      ) : (
        <p className="text-nevoa">Nenhum evento à venda agora.</p>
      )}
    </>
  );
}

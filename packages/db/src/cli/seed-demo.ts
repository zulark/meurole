import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { count, inArray, isNull, like, or } from 'drizzle-orm';
import { createDb } from '../client.js';
import { newId } from '../ids.js';
import {
  eventSessions,
  events,
  lots,
  orders,
  organizations,
  salesWindows,
  salesWindowTicketTypes,
  ticketTypes,
  users,
} from '../schema/index.js';
import { demoEvents, demoOrganizations, type DemoEvent, houseRulesFor } from './demo-data.js';

// Carga de demonstração no banco de desenvolvimento: empresas e eventos fictícios com flier e banner.
//   pnpm --filter @meurole/db seed:demo                      carrega (se ainda não houver)
//   pnpm --filter @meurole/db seed:demo -- --reset           apaga a demonstração e carrega de novo
//   pnpm --filter @meurole/db seed:demo -- --owner-email=... conta que aparece como criadora

// Prefixo das primeiras cargas; continua aqui só para o --reset encontrá-las.
const LEGACY_SLUG_PREFIX = 'demo-';
const BUCKET = 'event-covers';
const TIME_ZONE = 'America/Sao_Paulo';
const FLYERS_FOLDER = new URL('../../seed/flyers/', import.meta.url);
const BANNERS_FOLDER = new URL('../../seed/banners/', import.meta.url);

const databaseUrl = process.env.DATABASE_DIRECT_URL;
const supabaseUrl = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const args = process.argv.slice(2);
const shouldReset = args.includes('--reset');
const ownerEmail = args.find((arg) => arg.startsWith('--owner-email='))?.split('=')[1];

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

if (process.env.NODE_ENV === 'production') fail('Carga de demonstração não roda em produção.');
if (!databaseUrl) fail('DATABASE_DIRECT_URL não definida (veja .env.example).');
if (!supabaseUrl || !secretKey)
  fail('SUPABASE_URL e SUPABASE_SECRET_KEY são necessárias para enviar os fliers e banners.');

const storageHeaders = { apikey: secretKey, authorization: `Bearer ${secretKey}` };
const publicPrefix = `${supabaseUrl}/storage/v1/object/public/${BUCKET}/`;

async function ensureBucket() {
  const response = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
    method: 'POST',
    headers: { ...storageHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({
      id: BUCKET,
      name: BUCKET,
      public: true,
      file_size_limit: 5 * 1024 * 1024,
      allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'],
    }),
  });
  if (response.ok || response.status === 409) return;
  const body = await response.text();
  if (!/already exists/i.test(body)) fail(`Não foi possível criar o bucket: ${body}`);
}

async function uploadImage(path: string, bytes: Buffer): Promise<string> {
  const response = await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: {
      ...storageHeaders,
      'content-type': 'image/webp',
      'cache-control': 'max-age=31536000',
      'x-upsert': 'false',
    },
    body: new Uint8Array(bytes),
  });
  if (!response.ok) fail(`Falha ao enviar ${path}: ${await response.text()}`);
  return publicPrefix + path;
}

async function removeImages(urls: string[]) {
  const prefixes = urls
    .filter((url) => url.startsWith(publicPrefix))
    .map((url) => url.slice(publicPrefix.length));
  if (prefixes.length === 0) return;
  await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET}`, {
    method: 'DELETE',
    headers: { ...storageHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ prefixes }),
  });
}

function dateKeyPlusDays(days: number): string {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE });
  return new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

// São Paulo está em UTC−3 o ano todo desde 2019.
function localTime(dayOffset: number, time: string): Date {
  return new Date(`${dateKeyPlusDays(dayOffset)}T${time}:00-03:00`);
}

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

interface EventImages {
  coverUrl: string;
  bannerUrl: string;
}

function rowsForEvent(
  event: DemoEvent,
  organizationId: string,
  eventId: string,
  images: EventImages,
) {
  const now = new Date();
  const eventRow: typeof events.$inferInsert = {
    id: eventId,
    organizationId,
    title: event.title,
    slug: slugify(event.title),
    description: event.description,
    houseRules: houseRulesFor(event),
    category: event.category,
    coverImageUrl: images.coverUrl,
    bannerImageUrl: images.bannerUrl,
    venueName: event.venue.name,
    venueAddress: event.venue.address,
    city: event.venue.city,
    state: event.venue.state,
    timezone: TIME_ZONE,
    minimumAge: event.minimumAge ?? null,
    status: 'published',
    requiresNominalTickets: event.nominal ?? false,
    maxTicketsPerCpf: event.maxTicketsPerCpf ?? null,
    serviceFeeBasisPoints: event.serviceFeeBasisPoints ?? 1000,
    refundDeadlineHours: event.refundDeadlineHours === undefined ? 48 : event.refundDeadlineHours,
    refundAutoApprove: true,
    publishedAt: now,
  };
  const sessionRows: (typeof eventSessions.$inferInsert)[] = [];
  const ticketTypeRows: (typeof ticketTypes.$inferInsert)[] = [];
  const lotRows: (typeof lots.$inferInsert)[] = [];
  const windowRows: (typeof salesWindows.$inferInsert)[] = [];
  const windowTicketTypeRows: (typeof salesWindowTicketTypes.$inferInsert)[] = [];
  for (const session of event.sessions) {
    const sessionId = newId();
    const startsAt = localTime(session.dayOffset, session.time);
    sessionRows.push({
      id: sessionId,
      organizationId,
      eventId,
      startsAt,
      endsAt: new Date(startsAt.getTime() + session.durationHours * 3_600_000),
      doorsOpenAt: new Date(startsAt.getTime() - 3_600_000),
      queueMode: event.queueMode ?? 'off',
    });
    // Toda compra passa por uma janela de venda; aqui, venda geral aberta até o início da sessão.
    const salesWindowId = newId();
    windowRows.push({
      id: salesWindowId,
      organizationId,
      eventId,
      sessionId,
      kind: 'public',
      name: 'Venda geral',
      startsAt: new Date(now.getTime() - 3_600_000),
      endsAt: startsAt,
    });
    event.ticketTypes.forEach((ticketType, typeIndex) => {
      const ticketTypeId = newId();
      ticketTypeRows.push({
        id: ticketTypeId,
        organizationId,
        eventId,
        sessionId,
        name: ticketType.name,
        description: ticketType.description ?? null,
        maxPerOrder: ticketType.maxPerOrder ?? 6,
        halfPriceEnabled: ticketType.halfPrice ?? true,
        sortOrder: typeIndex,
      });
      windowTicketTypeRows.push({ salesWindowId, ticketTypeId, organizationId, eventId });
      ticketType.lots.forEach((lot, lotIndex) => {
        lotRows.push({
          id: newId(),
          organizationId,
          eventId,
          sessionId,
          ticketTypeId,
          sequence: lotIndex + 1,
          name: lot.name,
          priceCents: lot.priceCents,
          halfPriceCents: (ticketType.halfPrice ?? true) ? Math.round(lot.priceCents / 2) : null,
          quantity: lot.quantity,
          sold: Math.round(lot.quantity * lot.soldRatio),
        });
      });
    });
  }
  return { eventRow, sessionRows, ticketTypeRows, lotRows, windowRows, windowTicketTypeRows };
}

// Confere o catálogo antes de tocar no banco: chaves e slugs únicos, empresas, fliers e banners existentes.
function validateCatalog() {
  const organizationKeys = new Set<string>(demoOrganizations.map((org) => org.key));
  const keys = new Set<string>();
  const slugs = new Set<string>();
  for (const event of demoEvents) {
    const slug = slugify(event.title);
    if (keys.has(event.key)) fail(`Chave de evento repetida: ${event.key}`);
    if (slugs.has(slug)) fail(`Título repetido (slug ${slug}): ${event.title}`);
    if (!organizationKeys.has(event.organization))
      fail(`Empresa desconhecida em ${event.key}: ${event.organization}`);
    if (event.sessions.length === 0) fail(`Evento sem sessão: ${event.key}`);
    if (!existsSync(new URL(`${event.key}.webp`, FLYERS_FOLDER)))
      fail(`Flier não encontrado: seed/flyers/${event.key}.webp`);
    if (!existsSync(new URL(`${event.key}.webp`, BANNERS_FOLDER)))
      fail(`Banner não encontrado: seed/banners/${event.key}.webp`);
    keys.add(event.key);
    slugs.add(slug);
  }
}

async function mapInBatches<Item, Result>(
  items: Item[],
  batchSize: number,
  work: (item: Item) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = [];
  for (let start = 0; start < items.length; start += batchSize)
    results.push(...(await Promise.all(items.slice(start, start + batchSize).map(work))));
  return results;
}

validateCatalog();

const { sql, db } = createDb(databaseUrl, {
  max: 1,
  statementTimeoutMs: 60_000,
  applicationName: 'meurole-seed-demo',
});

try {
  const activeUsers = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(isNull(users.deletedAt));
  const owner = ownerEmail
    ? activeUsers.find((user) => user.email.toLowerCase() === ownerEmail.toLowerCase())
    : activeUsers.length === 1
      ? activeUsers[0]
      : undefined;
  if (!owner)
    fail(
      ownerEmail
        ? 'Nenhuma conta ativa com esse e-mail.'
        : 'Crie uma conta no site primeiro, ou indique qual usar com --owner-email=.',
    );

  const existing = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(
      or(
        inArray(
          organizations.slug,
          demoOrganizations.map((org) => slugify(org.name)),
        ),
        like(organizations.slug, `${LEGACY_SLUG_PREFIX}%`),
      ),
    );
  if (existing.length > 0) {
    if (!shouldReset) {
      process.stdout.write('A demonstração já está carregada. Use --reset para recriar.\n');
      process.exit(0);
    }
    const existingIds = existing.map((organization) => organization.id);
    const [orderCount] = await db
      .select({ total: count() })
      .from(orders)
      .where(inArray(orders.organizationId, existingIds));
    if ((orderCount?.total ?? 0) > 0)
      fail('Há pedidos nos eventos de demonstração; o reset apagaria histórico de compra.');
    const images = await db
      .select({ coverUrl: events.coverImageUrl, bannerUrl: events.bannerImageUrl })
      .from(events)
      .where(inArray(events.organizationId, existingIds));
    await db.delete(organizations).where(inArray(organizations.id, existingIds));
    await removeImages(
      images.flatMap((image) => [image.coverUrl, image.bannerUrl].filter((url) => url !== null)),
    );
    process.stdout.write(`Demonstração anterior removida (${existingIds.length} empresas).\n`);
  }

  await ensureBucket();
  const organizationIds = new Map<string, string>(
    demoOrganizations.map((org) => [org.key, newId()]),
  );
  const uploadedUrls: string[] = [];
  const prepared = await mapInBatches(demoEvents, 8, async (event) => {
    const organizationId = organizationIds.get(event.organization);
    if (!organizationId) fail(`Empresa desconhecida: ${event.organization}`);
    const eventId = newId();
    const flyer = await readFile(new URL(`${event.key}.webp`, FLYERS_FOLDER));
    const coverUrl = await uploadImage(`${organizationId}/${eventId}/${newId()}.webp`, flyer);
    uploadedUrls.push(coverUrl);
    const banner = await readFile(new URL(`${event.key}.webp`, BANNERS_FOLDER));
    const bannerUrl = await uploadImage(`${organizationId}/${eventId}/${newId()}.webp`, banner);
    uploadedUrls.push(bannerUrl);
    return rowsForEvent(event, organizationId, eventId, { coverUrl, bannerUrl });
  });

  try {
    await db.transaction(async (transaction) => {
      await transaction.insert(organizations).values(
        demoOrganizations.map((org) => ({
          id: organizationIds.get(org.key)!,
          name: org.name,
          slug: slugify(org.name),
          instagramHandle: `${slugify(org.name).replace(/-/g, '.')}.demo`,
          createdBy: owner.id,
        })),
      );
      for (const rows of prepared) {
        await transaction.insert(events).values(rows.eventRow);
        await transaction.insert(eventSessions).values(rows.sessionRows);
        await transaction.insert(ticketTypes).values(rows.ticketTypeRows);
        await transaction.insert(lots).values(rows.lotRows);
        await transaction.insert(salesWindows).values(rows.windowRows);
        await transaction.insert(salesWindowTicketTypes).values(rows.windowTicketTypeRows);
      }
    });
  } catch (error) {
    await removeImages(uploadedUrls);
    throw error;
  }

  const cities = new Set(demoEvents.map((event) => `${event.venue.city}/${event.venue.state}`));
  const sessionCount = prepared.reduce((total, rows) => total + rows.sessionRows.length, 0);
  process.stdout.write(
    `Carregados ${demoOrganizations.length} empresas, ${demoEvents.length} eventos e ${sessionCount} sessões em ${cities.size} cidades.\n`,
  );
} finally {
  await sql.end();
}

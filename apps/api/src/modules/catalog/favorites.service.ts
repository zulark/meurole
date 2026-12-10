import { Injectable } from '@nestjs/common';
import type { PublicEventSummaryDto, SuggestionsQuery } from '@meurole/contracts';
import { eventFavorites, events, orders } from '@meurole/db';
import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import { notFound } from '../../platform/errors/domain-error.js';
import { IdentityService } from '../identity/identity.service.js';
import { locationFilters, selectEventSummaries } from './public-catalog.service.js';

const SUGGESTION_LIMIT = 12;

@Injectable()
export class FavoritesService {
  constructor(
    private readonly db: DbService,
    private readonly identity: IdentityService,
  ) {}

  async list(user: AuthUser): Promise<PublicEventSummaryDto[]> {
    return this.db.transaction(userContext(user), async (transaction) => {
      const favoriteIds = transaction
        .select({ eventId: eventFavorites.eventId })
        .from(eventFavorites)
        .where(eq(eventFavorites.userId, user.id));
      const { items } = await selectEventSummaries(transaction, {
        requireUpcoming: false,
        filters: [inArray(events.id, favoriteIds)],
        limit: 200,
      });
      return items;
    });
  }

  async add(user: AuthUser, eventId: string): Promise<void> {
    await this.db.transaction(userContext(user), async (transaction) => {
      await this.identity.ensureUser(transaction, user);
      const [event] = await transaction
        .select({ id: events.id })
        .from(events)
        .where(and(eq(events.id, eventId), eq(events.status, 'published')));
      if (!event) throw notFound('event_not_found', 'Evento não encontrado.');
      await transaction
        .insert(eventFavorites)
        .values({ userId: user.id, eventId })
        .onConflictDoNothing();
    });
  }

  async remove(user: AuthUser, eventId: string): Promise<void> {
    await this.db.transaction(userContext(user), async (transaction) => {
      await transaction
        .delete(eventFavorites)
        .where(and(eq(eventFavorites.userId, user.id), eq(eventFavorites.eventId, eventId)));
    });
  }

  // Eventos futuros que a pessoa ainda não salvou nem comprou. Primeiro os das categorias
  // que ela salvou ou comprou; depois os que mais vendem.
  async suggestions(user: AuthUser, query: SuggestionsQuery): Promise<PublicEventSummaryDto[]> {
    return this.db.transaction(userContext(user), async (transaction) => {
      const favoritedEventIds = transaction
        .select({ eventId: eventFavorites.eventId })
        .from(eventFavorites)
        .where(eq(eventFavorites.userId, user.id));
      const purchasedEventIds = transaction
        .select({ eventId: orders.eventId })
        .from(orders)
        .where(and(eq(orders.userId, user.id), inArray(orders.status, ['paid', 'fulfilled'])));
      const preferredCategories = sql`(
        select ${events.category} from ${events}
        where ${events.category} is not null
          and (${inArray(events.id, favoritedEventIds)} or ${inArray(events.id, purchasedEventIds)})
      )`;
      const { items } = await selectEventSummaries(transaction, {
        filters: [
          ...locationFilters(query),
          notInArray(events.id, favoritedEventIds),
          notInArray(events.id, purchasedEventIds),
        ],
        orderFirst: [sql`(${events.category} in ${preferredCategories}) desc nulls last`],
        sort: 'popular',
        limit: SUGGESTION_LIMIT,
      });
      return items;
    });
  }
}

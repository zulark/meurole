import { index, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { app } from './app-schema.js';
import { events } from './catalog.js';
import { createdAtColumn } from './columns.js';
import { users } from './identity.js';

// Eventos que a pessoa salvou; também alimentam as sugestões.
export const eventFavorites = app.table(
  'event_favorites',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    createdAt: createdAtColumn(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.eventId] }),
    index('event_favorites_event_idx').on(table.eventId),
  ],
);

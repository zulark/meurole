import { timestamp } from 'drizzle-orm/pg-core';

export const createdAtColumn = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const updatedAtColumn = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

DROP INDEX "app"."events_organization_slug_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "events_slug_unique" ON "app"."events" USING btree ("slug");
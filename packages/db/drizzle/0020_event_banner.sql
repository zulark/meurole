ALTER TABLE "app"."events" ADD COLUMN "banner_image_url" text;--> statement-breakpoint
COMMENT ON COLUMN app.events.banner_image_url IS 'Banner horizontal do evento (arte larga para o destaque da home), no Storage público.';

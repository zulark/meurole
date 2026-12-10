ALTER TABLE "app"."events" ADD COLUMN "house_rules" text;--> statement-breakpoint
ALTER TABLE "app"."organizations" ADD COLUMN "instagram_handle" text;--> statement-breakpoint
COMMENT ON COLUMN app.events.house_rules IS 'Normas da casa para o público (vestimenta, horário de entrada, documentos, itens proibidos), uma por linha.';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.instagram_handle IS 'Perfil da produtora no Instagram, sem o @, mostrado na página pública.';

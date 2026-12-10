-- Favoritos: cada pessoa só vê, cria e apaga os próprios.
GRANT SELECT, INSERT, DELETE ON app.event_favorites TO app_api;
--> statement-breakpoint
ALTER TABLE app.event_favorites ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY event_favorites_self_read ON app.event_favorites FOR SELECT TO app_api
  USING (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY event_favorites_self_insert ON app.event_favorites FOR INSERT TO app_api
  WITH CHECK (user_id = app.current_user_id() AND app.event_is_published(event_id));
--> statement-breakpoint
CREATE POLICY event_favorites_self_delete ON app.event_favorites FOR DELETE TO app_api
  USING (user_id = app.current_user_id());
--> statement-breakpoint
DO $$
DECLARE supabase_role text;
BEGIN
  FOREACH supabase_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = supabase_role) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA app FROM %I', supabase_role);
    END IF;
  END LOOP;
END
$$;
--> statement-breakpoint
-- A exclusão de conta passa a apagar também os favoritos.
CREATE OR REPLACE FUNCTION app.anonymize_current_user() RETURNS timestamptz
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
DECLARE
  target_user_id uuid := app.current_user_id();
  previous_email text;
  deletion_time timestamptz := now();
BEGIN
  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'anonymize_current_user exige app.user_id';
  END IF;

  SELECT email INTO previous_email FROM app.users WHERE id = target_user_id FOR UPDATE;

  UPDATE app.users
     SET email = 'conta-excluida-' || target_user_id || '@meurole.invalid',
         full_name = NULL,
         cpf_encrypted = NULL,
         cpf_hash = NULL,
         cpf_last_digits = NULL,
         phone = NULL,
         birth_date = NULL,
         deleted_at = deletion_time
   WHERE id = target_user_id;

  UPDATE app.order_items
     SET holder_name = NULL, holder_cpf_hash = NULL, holder_cpf_last_digits = NULL
   WHERE user_id = target_user_id;

  UPDATE app.tickets
     SET holder_name = NULL, holder_cpf_last_digits = NULL
   WHERE owner_user_id = target_user_id;

  DELETE FROM app.event_favorites WHERE user_id = target_user_id;
  DELETE FROM app.organization_members WHERE user_id = target_user_id;
  DELETE FROM app.organization_invites WHERE lower(email) = lower(previous_email);

  RETURN deletion_time;
END
$$;
--> statement-breakpoint
COMMENT ON TABLE app.event_favorites IS 'Eventos salvos por cada pessoa; também alimentam as sugestões.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_favorites.user_id IS 'Quem salvou.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_favorites.event_id IS 'Evento salvo.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_favorites.created_at IS 'Quando foi salvo.';
--> statement-breakpoint
COMMENT ON TYPE app.consent_source IS 'Origem da decisão: web (site), dashboard (painel), mobile (app).';

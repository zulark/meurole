-- Registro de consentimento não se edita nem se apaga pela API: só inserção e leitura do próprio usuário.
GRANT SELECT, INSERT ON app.user_consents TO app_api;
--> statement-breakpoint
ALTER TABLE app.user_consents ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY user_consents_self_read ON app.user_consents FOR SELECT TO app_api
  USING (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY user_consents_self_insert ON app.user_consents FOR INSERT TO app_api
  WITH CHECK (user_id = app.current_user_id());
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

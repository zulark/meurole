REVOKE ALL ON SCHEMA app FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA app FROM PUBLIC;
--> statement-breakpoint
-- Papéis do Supabase só existem no ambiente hospedado/local da Supabase CLI.
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA app FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA app FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA app FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA app REVOKE ALL ON TABLES FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA app REVOKE ALL ON SEQUENCES FROM %I', r);
    END IF;
  END LOOP;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA app TO app_api, app_worker;
--> statement-breakpoint
GRANT SELECT, INSERT ON app.outbox_events TO app_api;
--> statement-breakpoint
GRANT SELECT, UPDATE ON app.outbox_events TO app_worker;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.idempotency_keys TO app_api;
--> statement-breakpoint
GRANT SELECT, DELETE ON app.idempotency_keys TO app_worker;
--> statement-breakpoint
GRANT SELECT, INSERT ON app.audit_log TO app_api;
--> statement-breakpoint
GRANT SELECT ON app.audit_log TO app_worker;
--> statement-breakpoint
ALTER TABLE app.audit_log ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY audit_log_api_tenant ON app.audit_log
  FOR ALL TO app_api
  USING (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY audit_log_worker_all ON app.audit_log
  FOR SELECT TO app_worker
  USING (true);
--> statement-breakpoint
ALTER TABLE app.idempotency_keys ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY idempotency_keys_api_owner ON app.idempotency_keys
  FOR ALL TO app_api
  USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  WITH CHECK (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY idempotency_keys_worker_all ON app.idempotency_keys
  FOR ALL TO app_worker
  USING (true);

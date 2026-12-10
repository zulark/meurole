-- Portaria: a empresa marca como usado só ingresso dos próprios eventos que ainda está válido.
GRANT UPDATE (status, used_at, checked_in_by) ON app.tickets TO app_api;
--> statement-breakpoint
CREATE POLICY tickets_tenant_check_in ON app.tickets FOR UPDATE TO app_api
  USING (organization_id = app.current_organization_id() AND status = 'valid')
  WITH CHECK (
    organization_id = app.current_organization_id()
    AND status = 'used'
    AND checked_in_by = app.current_user_id()
  );
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.checked_in_by IS 'Quem liberou a entrada na portaria.';

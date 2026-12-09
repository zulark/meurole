CREATE FUNCTION app.current_user_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
--> statement-breakpoint
CREATE FUNCTION app.current_organization_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.organization_id', true), '')::uuid $$;
--> statement-breakpoint
CREATE FUNCTION app.current_user_email() RETURNS text
  LANGUAGE sql STABLE
  AS $$ SELECT lower(nullif(current_setting('app.user_email', true), '')) $$;
--> statement-breakpoint
-- SECURITY DEFINER: consultas usadas dentro de policies, sem recursão de RLS.
CREATE FUNCTION app.event_is_published(target_event_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$ SELECT EXISTS (SELECT 1 FROM app.events WHERE id = target_event_id AND status = 'published') $$;
--> statement-breakpoint
CREATE FUNCTION app.organization_has_published_events(target_organization_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$ SELECT EXISTS (SELECT 1 FROM app.events WHERE organization_id = target_organization_id AND status = 'published') $$;
--> statement-breakpoint
CREATE FUNCTION app.is_member_of(target_organization_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$ SELECT EXISTS (
    SELECT 1 FROM app.organization_members
    WHERE organization_id = target_organization_id AND user_id = app.current_user_id()
  ) $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.current_user_id(), app.current_organization_id(), app.current_user_email(),
  app.event_is_published(uuid), app.organization_has_published_events(uuid), app.is_member_of(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.current_user_id(), app.current_organization_id(), app.current_user_email(),
  app.event_is_published(uuid), app.organization_has_published_events(uuid), app.is_member_of(uuid) TO app_api, app_worker;
--> statement-breakpoint
DO $$
DECLARE supabase_role text;
BEGIN
  FOREACH supabase_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = supabase_role) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA app FROM %I', supabase_role);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM %I', supabase_role);
    END IF;
  END LOOP;
END
$$;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON
  app.users, app.organization_members, app.organization_invites, app.events, app.event_sessions,
  app.ticket_types, app.lots, app.sales_windows, app.access_codes
  TO app_api;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.organizations TO app_api;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON app.sales_window_ticket_types, app.access_list_entries TO app_api;
--> statement-breakpoint
GRANT SELECT ON
  app.users, app.organizations, app.organization_members, app.organization_invites, app.events,
  app.event_sessions, app.ticket_types, app.lots, app.sales_windows, app.sales_window_ticket_types,
  app.access_codes, app.access_list_entries
  TO app_worker;
--> statement-breakpoint
GRANT UPDATE ON app.lots, app.events, app.event_sessions TO app_worker;
--> statement-breakpoint
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'users', 'organizations', 'organization_members', 'organization_invites', 'events',
    'event_sessions', 'ticket_types', 'lots', 'sales_windows', 'sales_window_ticket_types',
    'access_codes', 'access_list_entries'
  ] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY %I ON app.%I FOR ALL TO app_worker USING (true) WITH CHECK (true)', table_name || '_worker_all', table_name);
  END LOOP;
END
$$;
--> statement-breakpoint
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'organization_members', 'organization_invites', 'events', 'event_sessions', 'ticket_types',
    'lots', 'sales_windows', 'sales_window_ticket_types', 'access_codes', 'access_list_entries'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR ALL TO app_api USING (organization_id = app.current_organization_id()) WITH CHECK (organization_id = app.current_organization_id())',
      table_name || '_tenant', table_name
    );
  END LOOP;
END
$$;
--> statement-breakpoint
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'event_sessions', 'ticket_types', 'lots', 'sales_windows', 'sales_window_ticket_types'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR SELECT TO app_api USING (app.event_is_published(event_id))',
      table_name || '_public_read', table_name
    );
  END LOOP;
END
$$;
--> statement-breakpoint
CREATE POLICY events_public_read ON app.events FOR SELECT TO app_api USING (status = 'published');
--> statement-breakpoint
CREATE POLICY organizations_tenant ON app.organizations FOR ALL TO app_api
  USING (id = app.current_organization_id())
  WITH CHECK (id = app.current_organization_id());
--> statement-breakpoint
CREATE POLICY organizations_member_read ON app.organizations FOR SELECT TO app_api
  USING (app.is_member_of(id));
--> statement-breakpoint
CREATE POLICY organizations_public_read ON app.organizations FOR SELECT TO app_api
  USING (app.organization_has_published_events(id));
--> statement-breakpoint
CREATE POLICY organization_members_own_read ON app.organization_members FOR SELECT TO app_api
  USING (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY organization_invites_invitee_read ON app.organization_invites FOR SELECT TO app_api
  USING (email = app.current_user_email());
--> statement-breakpoint
CREATE POLICY organization_invites_invitee_accept ON app.organization_invites FOR UPDATE TO app_api
  USING (email = app.current_user_email())
  WITH CHECK (email = app.current_user_email());
--> statement-breakpoint
CREATE POLICY users_self ON app.users FOR ALL TO app_api
  USING (id = app.current_user_id())
  WITH CHECK (id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY users_fellow_members_read ON app.users FOR SELECT TO app_api
  USING (EXISTS (
    SELECT 1 FROM app.organization_members member
    WHERE member.user_id = users.id AND member.organization_id = app.current_organization_id()
  ));

-- Operações de estoque e cota que o comprador dispara em tabelas de outra empresa.
-- O papel app_api não tem permissão direta nessas tabelas: só por estas funções, que fazem
-- um UPDATE condicional e devolvem se conseguiram.
CREATE FUNCTION app.reserve_lot_stock(target_lot_id uuid, amount integer) RETURNS boolean
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
BEGIN
  IF amount <= 0 OR app.current_user_id() IS NULL THEN
    RETURN false;
  END IF;
  UPDATE app.lots
     SET held = held + amount
   WHERE id = target_lot_id
     AND held + sold + amount <= quantity
     AND app.event_is_published(event_id);
  RETURN FOUND;
END
$$;
--> statement-breakpoint
CREATE FUNCTION app.release_lot_stock(target_lot_id uuid, amount integer) RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$ UPDATE app.lots SET held = held - amount WHERE id = target_lot_id AND amount > 0 $$;
--> statement-breakpoint
CREATE FUNCTION app.reserve_quota(
  target_scope text, target_scope_id uuid, target_subject text, amount integer, maximum integer
) RETURNS boolean
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
BEGIN
  IF amount <= 0 OR amount > maximum OR app.current_user_id() IS NULL THEN
    RETURN false;
  END IF;
  INSERT INTO app.quota_counters AS counter (scope, scope_id, subject, used)
  VALUES (target_scope, target_scope_id, target_subject, amount)
  ON CONFLICT (scope, scope_id, subject) DO UPDATE
     SET used = counter.used + excluded.used, updated_at = now()
   WHERE counter.used + excluded.used <= maximum;
  RETURN FOUND;
END
$$;
--> statement-breakpoint
CREATE FUNCTION app.release_quota(
  target_scope text, target_scope_id uuid, target_subject text, amount integer
) RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
    UPDATE app.quota_counters SET used = used - amount, updated_at = now()
     WHERE scope = target_scope AND scope_id = target_scope_id AND subject = target_subject AND amount > 0
  $$;
--> statement-breakpoint
-- Consome um uso do código; devolve o id do código, ou null se não existe ou esgotou.
CREATE FUNCTION app.consume_access_code(target_sales_window_id uuid, target_code_hash text) RETURNS uuid
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
DECLARE consumed_code_id uuid;
BEGIN
  IF app.current_user_id() IS NULL THEN
    RETURN NULL;
  END IF;
  UPDATE app.access_codes
     SET used_count = used_count + 1
   WHERE sales_window_id = target_sales_window_id
     AND code_hash = target_code_hash
     AND used_count < max_uses
  RETURNING id INTO consumed_code_id;
  RETURN consumed_code_id;
END
$$;
--> statement-breakpoint
CREATE FUNCTION app.release_access_code(target_access_code_id uuid) RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$ UPDATE app.access_codes SET used_count = used_count - 1 WHERE id = target_access_code_id $$;
--> statement-breakpoint
CREATE FUNCTION app.is_on_access_list(target_sales_window_id uuid, identifier_hashes text[]) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT EXISTS (
      SELECT 1 FROM app.access_list_entries
       WHERE sales_window_id = target_sales_window_id AND identifier_hash = ANY (identifier_hashes)
    )
  $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION
  app.reserve_lot_stock(uuid, integer), app.release_lot_stock(uuid, integer),
  app.reserve_quota(text, uuid, text, integer, integer), app.release_quota(text, uuid, text, integer),
  app.consume_access_code(uuid, text), app.release_access_code(uuid),
  app.is_on_access_list(uuid, text[])
  FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION
  app.reserve_lot_stock(uuid, integer), app.release_lot_stock(uuid, integer),
  app.reserve_quota(text, uuid, text, integer, integer), app.release_quota(text, uuid, text, integer),
  app.consume_access_code(uuid, text), app.release_access_code(uuid),
  app.is_on_access_list(uuid, text[])
  TO app_api, app_worker;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.orders, app.payments TO app_api;
--> statement-breakpoint
GRANT SELECT, INSERT ON app.order_items TO app_api;
--> statement-breakpoint
GRANT SELECT ON app.tickets TO app_api;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.orders, app.order_items, app.payments, app.tickets,
  app.payment_events, app.quota_counters TO app_worker;
--> statement-breakpoint
-- Falha inesperada libera a chave de idempotência para uma nova tentativa.
GRANT DELETE ON app.idempotency_keys TO app_api;
--> statement-breakpoint
-- O worker (e o webhook, que roda com o papel do worker) grava eventos de domínio no outbox.
GRANT INSERT ON app.outbox_events TO app_worker;
--> statement-breakpoint
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'orders', 'order_items', 'payments', 'tickets', 'payment_events', 'quota_counters'
  ] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY %I ON app.%I FOR ALL TO app_worker USING (true) WITH CHECK (true)', table_name || '_worker_all', table_name);
  END LOOP;
END
$$;
--> statement-breakpoint
-- Comprador: enxerga e cria só os próprios pedidos, e só para eventos publicados.
CREATE POLICY orders_buyer_read ON app.orders FOR SELECT TO app_api
  USING (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY orders_buyer_insert ON app.orders FOR INSERT TO app_api
  WITH CHECK (user_id = app.current_user_id() AND app.event_is_published(event_id));
--> statement-breakpoint
CREATE POLICY orders_buyer_update ON app.orders FOR UPDATE TO app_api
  USING (user_id = app.current_user_id())
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY order_items_buyer_read ON app.order_items FOR SELECT TO app_api
  USING (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY order_items_buyer_insert ON app.order_items FOR INSERT TO app_api
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY payments_buyer ON app.payments FOR ALL TO app_api
  USING (user_id = app.current_user_id())
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY tickets_owner_read ON app.tickets FOR SELECT TO app_api
  USING (owner_user_id = app.current_user_id());
--> statement-breakpoint
-- Quem comprou continua vendo o evento e a sessão mesmo se forem cancelados depois.
CREATE FUNCTION app.has_order_for_event(target_event_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT EXISTS (
      SELECT 1 FROM app.orders WHERE event_id = target_event_id AND user_id = app.current_user_id()
    )
  $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.has_order_for_event(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.has_order_for_event(uuid) TO app_api, app_worker;
--> statement-breakpoint
CREATE POLICY events_buyer_read ON app.events FOR SELECT TO app_api
  USING (app.has_order_for_event(id));
--> statement-breakpoint
CREATE POLICY event_sessions_buyer_read ON app.event_sessions FOR SELECT TO app_api
  USING (app.has_order_for_event(event_id));
--> statement-breakpoint
-- Empresa: lê as vendas dos próprios eventos (relatórios e suporte).
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['orders', 'order_items', 'payments', 'tickets'] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR SELECT TO app_api USING (organization_id = app.current_organization_id())',
      table_name || '_tenant_read', table_name
    );
  END LOOP;
END
$$;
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
